import {
  Injectable,
  Logger,
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

interface ParsedDsn {
  storeUrl: string;
  publicKey: string;
}

export function parseSentryDsn(dsn?: string): ParsedDsn | null {
  if (!dsn || !dsn.trim()) return null;
  try {
    const url = new URL(dsn.trim());
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, '');
    if (!publicKey || !projectId) return null;
    return {
      publicKey,
      storeUrl: `${url.protocol}//${url.host}/api/${projectId}/store/`,
    };
  } catch {
    return null;
  }
}

@Injectable()
export class ObservabilityService {
  private readonly logger = new Logger(ObservabilityService.name);

  async captureException(err: unknown, context?: Record<string, unknown>) {
    const error = err instanceof Error ? err : new Error(String(err));
    this.logger.error(error.message, error.stack);

    const parsed = parseSentryDsn(process.env.SENTRY_DSN);
    if (!parsed) return { sent: false, reason: 'SENTRY_DSN not configured' };

    try {
      const res = await fetch(parsed.storeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=daastaan-api/1.0, sentry_key=${parsed.publicKey}`,
        },
        body: JSON.stringify({
          platform: 'node',
          level: 'error',
          environment: process.env.NODE_ENV || 'development',
          server_name: 'daastaan-api',
          message: error.message,
          exception: {
            values: [
              {
                type: error.name || 'Error',
                value: error.message,
              },
            ],
          },
          extra: context || {},
          timestamp: Math.floor(Date.now() / 1000),
        }),
      });
      return { sent: res.ok, status: res.status };
    } catch {
      return { sent: false };
    }
  }
}

@Catch()
export class SentryExceptionFilter implements ExceptionFilter {
  constructor(private readonly observability: ObservabilityService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse();
    const req = ctx.getRequest();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    if (status >= 500) {
      void this.observability.captureException(exception, {
        method: req?.method,
        url: req?.url,
        status,
      });
    }

    if (exception instanceof HttpException) {
      const response = exception.getResponse();
      const rawMessage =
        typeof response === 'string'
          ? response
          : (response as any)?.message || exception.message || 'Request failed';
      const fields =
        typeof response === 'object' && Array.isArray((response as any)?.message)
          ? (response as any).message
          : undefined;
      const normalizedMessage = Array.isArray(rawMessage)
        ? rawMessage.join('; ')
        : String(rawMessage);
      const code = `HTTP_${status}`;

      res.status(status).json(
        typeof response === 'string'
          ? {
              statusCode: status,
              message: normalizedMessage,
              error: { code, message: normalizedMessage },
            }
          : {
              ...((typeof response === 'object' && response) || {}),
              statusCode: status,
              message: normalizedMessage,
              error: {
                code: (response as any)?.errorCode || code,
                message: normalizedMessage,
                ...(fields ? { fields } : {}),
              },
            },
      );
      return;
    }

    res.status(status).json({
      statusCode: status,
      message: 'Internal server error',
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      },
      timestamp: new Date().toISOString(),
    });
  }
}
