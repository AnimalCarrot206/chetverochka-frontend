import type { paths } from './generated';

export type ApiPath = keyof paths;

export type HealthResponse =
  paths['/api/health/live']['get']['responses']['200']['content']['application/json'];

export type AuthResponse =
  paths['/api/auth/login']['post']['responses']['200']['content']['application/json'];

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '');

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Проверьте корректность отправленных данных',
  401: 'Требуется вход',
  403: 'Доступ запрещён',
  404: 'Ресурс не найден',
  409: 'Данные уже изменены, обновите страницу',
  413: 'Файл превышает допустимый размер',
  415: 'Тип файла не поддерживается',
  422: 'Проверьте корректность отправленных данных',
  429: 'Слишком много запросов, повторите позже',
  500: 'Внутренняя ошибка сервера',
  503: 'Сервис временно недоступен',
};

const CSRF_PROTECTED_PATHS = new Set<ApiPath>(['/api/auth/refresh', '/api/auth/logout']);

const NO_REFRESH_PATHS = new Set<ApiPath>([
  '/api/auth/register',
  '/api/auth/verify',
  '/api/auth/resend',
  '/api/auth/login',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
]);

let accessToken: string | null = null;
let refreshPromise: Promise<AuthResponse['data'] | null> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function clearAccessToken(): void {
  accessToken = null;
}

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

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
  const isServerError = status >= 500;
  let code = isServerError ? 'INTERNAL_ERROR' : 'REQUEST_FAILED';
  let message = fallbackMessage;
  let details: Record<string, unknown> | undefined;
  let traceId = headers?.get('x-request-id') ?? undefined;

  if (isRecord(payload) && isRecord(payload.error)) {
    const body = payload.error;
    if (typeof body.code === 'string') {
      code = body.code;
    }
    if (!isServerError && typeof body.message === 'string' && body.message.trim() !== '') {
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
  query?: Record<string, string | number | boolean | undefined>;
  pathParams?: Record<string, string>;
  skipAuthRefresh?: boolean;
}

function resolveUrl(path: ApiPath, options: ApiRequestOptions): string {
  let resolvedPath: string = path;
  if (options.pathParams !== undefined) {
    for (const [name, value] of Object.entries(options.pathParams)) {
      resolvedPath = resolvedPath.replace(`{${name}}`, encodeURIComponent(value));
    }
  }
  const relative = resolvedPath.startsWith('/api/') ? resolvedPath.slice(4) : resolvedPath;
  const baseUrl = `${API_BASE_URL}${relative}`;
  if (options.query === undefined) {
    return baseUrl;
  }
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(options.query)) {
    if (value !== undefined) {
      search.set(name, String(value));
    }
  }
  const queryString = search.toString();
  return queryString === '' ? baseUrl : `${baseUrl}?${queryString}`;
}

async function readJson(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

async function performRefresh(): Promise<AuthResponse['data'] | null> {
  try {
    const response = await fetch(resolveUrl('/api/auth/refresh', {}), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'X-CSRF-Guard': '1',
      },
      credentials: 'include',
    });
    if (!response.ok) {
      accessToken = null;
      return null;
    }
    const payload = await readJson(response);
    if (!isRecord(payload) || !isRecord(payload.data)) {
      accessToken = null;
      return null;
    }
    const data = payload.data;
    if (typeof data.accessToken !== 'string' || data.accessToken === '') {
      accessToken = null;
      return null;
    }
    accessToken = data.accessToken;
    return data as unknown as AuthResponse['data'];
  } catch {
    accessToken = null;
    return null;
  }
}

export function refreshAccessToken(): Promise<AuthResponse['data'] | null> {
  if (refreshPromise !== null) {
    return refreshPromise;
  }
  refreshPromise = (async () => {
    try {
      return await performRefresh();
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

function buildHeaders(path: ApiPath, method: string, options: ApiRequestOptions): Headers {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (accessToken !== null) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  if (method === 'POST' && CSRF_PROTECTED_PATHS.has(path)) {
    headers.set('X-CSRF-Guard', '1');
  }
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  return headers;
}

function buildBody(options: ApiRequestOptions): BodyInit | undefined {
  if (options.body === undefined) {
    return undefined;
  }
  if (options.body instanceof FormData) {
    return options.body;
  }
  return JSON.stringify(options.body);
}

function send(path: ApiPath, method: string, options: ApiRequestOptions): Promise<Response> {
  return fetch(resolveUrl(path, options), {
    method,
    headers: buildHeaders(path, method, options),
    body: buildBody(options),
    credentials: 'include',
    signal: options.signal,
  });
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }
  const payload = await readJson(response);
  if (!response.ok) {
    throw parseApiError(response.status, payload, response.headers);
  }
  return payload as T;
}

export async function apiRequest<T>(path: ApiPath, options: ApiRequestOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const canRefresh = !NO_REFRESH_PATHS.has(path) && options.skipAuthRefresh !== true;

  let response = await send(path, method, options);

  if (response.status === 401 && canRefresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed === null) {
      accessToken = null;
      sessionExpiredHandler?.();
    } else {
      response = await send(path, method, options);
      if (response.status === 401) {
        accessToken = null;
        sessionExpiredHandler?.();
      }
    }
  }

  return parseResponse<T>(response);
}

export type ApiDownloadOptions = ApiRequestOptions;

export interface ApiDownloadResult {
  blob: Blob;
  filename: string | null;
  contentType: string;
}

function filenameFromDisposition(header: string | null): string | null {
  if (header === null) {
    return null;
  }
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8Match?.[1] !== undefined) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(header);
  return plainMatch?.[1] ?? null;
}

export async function apiDownload(
  path: ApiPath,
  options: ApiDownloadOptions = {},
): Promise<ApiDownloadResult> {
  const method = (options.method ?? 'GET').toUpperCase();
  const canRefresh = !NO_REFRESH_PATHS.has(path) && options.skipAuthRefresh !== true;

  let response = await send(path, method, options);

  if (response.status === 401 && canRefresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed === null) {
      accessToken = null;
      sessionExpiredHandler?.();
    } else {
      response = await send(path, method, options);
      if (response.status === 401) {
        accessToken = null;
        sessionExpiredHandler?.();
      }
    }
  }

  if (!response.ok) {
    const payload = await readJson(response);
    throw parseApiError(response.status, payload, response.headers);
  }

  return {
    blob: await response.blob(),
    filename: filenameFromDisposition(response.headers.get('content-disposition')),
    contentType: response.headers.get('content-type') ?? '',
  };
}

export function getHealthLive(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/api/health/live', { signal });
}
