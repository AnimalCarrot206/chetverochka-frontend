import type { paths } from './generated';

export type HealthResponse =
  paths['/api/health/live']['get']['responses']['200']['content']['application/json'];

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '');

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Проверьте корректность отправленных данных',
  401: 'Требуется вход',
  403: 'Доступ запрещён',
  404: 'Ресурс не найден',
  409: 'Данные уже изменены, обновите страницу',
  413: 'Файл превышает допустимый размер',
  415: 'Тип файла не поддерживается',
  422: 'Не удалось выполнить действие',
  429: 'Слишком много запросов, повторите позже',
  500: 'Внутренняя ошибка сервера',
  503: 'Сервис временно недоступен',
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
    readonly traceId?: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseApiError(status: number, payload: unknown, headers?: Headers): ApiError {
  const fallbackMessage = FALLBACK_MESSAGES[status] ?? 'Не удалось выполнить запрос';
  let code = status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED';
  let message = fallbackMessage;
  let details: Record<string, unknown> | undefined;
  let traceId = headers?.get('x-request-id') ?? undefined;

  if (isRecord(payload) && isRecord(payload.error)) {
    const body = payload.error;
    if (typeof body.code === 'string') {
      code = body.code;
    }
    if (typeof body.message === 'string' && body.message.trim() !== '') {
      message = body.message;
    }
    if (isRecord(body.details)) {
      details = body.details;
    }
    if (typeof body.traceId === 'string') {
      traceId = body.traceId;
    }
  }

  const retryAfterHeader = headers?.get('retry-after');
  const retryAfterSeconds =
    retryAfterHeader !== null && retryAfterHeader !== undefined && /^\d+$/.test(retryAfterHeader)
      ? Number.parseInt(retryAfterHeader, 10)
      : undefined;

  return new ApiError(status, code, message, details, traceId, retryAfterSeconds);
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body,
    credentials: 'include',
    signal: options.signal,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') ?? '';
  let payload: unknown = null;
  if (contentType.includes('application/json')) {
    try {
      payload = (await response.json()) as unknown;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    throw parseApiError(response.status, payload, response.headers);
  }

  return payload as T;
}

export function getHealthLive(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health/live', { signal });
}
