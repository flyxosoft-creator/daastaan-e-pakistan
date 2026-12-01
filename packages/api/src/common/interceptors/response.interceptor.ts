import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common'

export interface PaginatedResult<T> {
  items: T[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface ApiResponse<T> {
  data: T
  meta: PaginatedResult<T>['meta'] | null
  error: null
}

function isPaginatedResult<T>(value: unknown): value is PaginatedResult<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'items' in value &&
    'meta' in value &&
    Array.isArray((value as PaginatedResult<T>).items)
  )
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, any> {
  intercept(_context: ExecutionContext, next: CallHandler<T>): any {
    const transformPayload = (data: unknown): ApiResponse<T | T[]> => {
      if (isPaginatedResult<T>(data)) {
        return {
          data: data.items,
          meta: data.meta,
          error: null,
        }
      }

      return {
        data: data as T,
        meta: null,
        error: null,
      }
    }

    return (next.handle() as any).pipe((source: any): any => ({
      subscribe(observer: any) {
        return source.subscribe({
          next: (val: unknown) => observer.next(transformPayload(val)),
          error: (err: unknown) => observer.error(err),
          complete: () => observer.complete(),
        })
      },
    }))
  }
}
