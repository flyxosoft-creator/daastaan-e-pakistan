export async function reportWebError(
  err: unknown,
  context?: Record<string, unknown>,
) {
  const error = err instanceof Error ? err : new Error(String(err));
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN || '';
  if (!dsn) return { sent: false };

  try {
    const url = new URL(dsn.trim());
    const publicKey = url.username;
    const projectId = url.pathname.replace(/^\/+/, '');
    if (!publicKey || !projectId) return { sent: false };

    const storeUrl = `${url.protocol}//${url.host}/api/${projectId}/store/`;
    const res = await fetch(storeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=daastaan-web/1.0, sentry_key=${publicKey}`,
      },
      body: JSON.stringify({
        platform: 'javascript',
        level: 'error',
        environment: process.env.NODE_ENV || 'development',
        message: error.message,
        exception: {
          values: [{ type: error.name || 'Error', value: error.message }],
        },
        extra: context || {},
        timestamp: Math.floor(Date.now() / 1000),
      }),
    });
    return { sent: res.ok };
  } catch {
    return { sent: false };
  }
}
