import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  apiRequest,
  parseApiError,
  setAccessToken,
  setSessionExpiredHandler,
} from './client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

describe('parseApiError', () => {
  it('reads the unified server error envelope', () => {
    const headers = new Headers({ 'x-request-id': 'header-trace' });
    const error = parseApiError(
      409,
      {
        error: {
          code: 'BUDGET_EXCEEDED',
          message: 'Согласуйте увеличение бюджета',
          details: { requiredEventBudget: '1036.50' },
          traceId: 'demo-001',
        },
      },
      headers,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(409);
    expect(error.code).toBe('BUDGET_EXCEEDED');
    expect(error.message).toBe('Согласуйте увеличение бюджета');
    expect(error.details).toEqual({ requiredEventBudget: '1036.50' });
    expect(error.traceId).toBe('demo-001');
  });

  it('falls back to a localized message for non-JSON responses', () => {
    const error = parseApiError(413, null, new Headers({ 'retry-after': '30' }));
    expect(error.code).toBe('REQUEST_FAILED');
    expect(error.message).toBe('Файл превышает допустимый размер');
    expect(error.retryAfterSeconds).toBe(30);
  });

  it('keeps rate limit details from headers', () => {
    const error = parseApiError(429, null, new Headers({ 'retry-after': '60' }));
    expect(error.message).toBe('Слишком много запросов, повторите позже');
    expect(error.retryAfterSeconds).toBe(60);
  });

  it('does not expose a raw server message for 500 responses', () => {
    const error = parseApiError(500, {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'SyntaxError: secret stack trace',
        traceId: 'trace-500',
      },
    });
    expect(error.status).toBe(500);
    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.message).toBe('Внутренняя ошибка сервера');
    expect(error.traceId).toBe('trace-500');
  });
});

describe('apiRequest session handling', () => {
  beforeEach(() => {
    setAccessToken(null);
    setSessionExpiredHandler(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setAccessToken(null);
    setSessionExpiredHandler(null);
  });

  it('uses a single refresh for concurrent 401 responses and retries each request once', async () => {
    let refreshCount = 0;
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      const url = requestUrl(input);
      if (url.endsWith('/api/auth/refresh')) {
        refreshCount += 1;
        expect(init?.credentials).toBe('include');
        const headers = new Headers(init?.headers);
        expect(headers.get('x-csrf-guard')).toBe('1');
        expect(init?.body).toBeUndefined();
        return Promise.resolve(
          jsonResponse({
            data: {
              accessToken: 'fresh-token',
              expiresIn: 900,
              user: {
                id: 'user-1',
                email: 'user@example.com',
                fullName: 'Тест Пользователь',
                phone: null,
                role: 'ORGANIZER',
                status: 'ACTIVE',
                verifiedAt: null,
                createdAt: '2026-01-01T00:00:00.000Z',
                version: 1,
                supplier: null,
              },
            },
          }),
        );
      }

      const headers = new Headers(init?.headers);
      if (url.endsWith('/api/users/me') && headers.get('authorization') === 'Bearer fresh-token') {
        return Promise.resolve(jsonResponse({ data: { ok: true } }));
      }
      if (init?.body !== undefined) {
        return Promise.resolve(jsonResponse({ data: { ok: true } }));
      }
      return Promise.resolve(
        jsonResponse(
          { error: { code: 'SESSION_EXPIRED', message: 'Сессия истекла', traceId: 'trace-1' } },
          401,
        ),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await Promise.all([
      apiRequest<{ data: { ok: boolean } }>('/api/users/me'),
      apiRequest<{ data: { ok: boolean } }>('/api/users/me'),
    ]);

    expect(results.every((item) => item.data.ok)).toBe(true);
    expect(refreshCount).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('does not repeat a failed request more than once after refresh', async () => {
    let refreshCount = 0;
    let resourceCalls = 0;
    const expiredHandler = vi.fn();
    setSessionExpiredHandler(expiredHandler);

    const fetchMock = vi.fn<typeof fetch>((input) => {
      const url = requestUrl(input);
      if (url.endsWith('/api/auth/refresh')) {
        refreshCount += 1;
        return Promise.resolve(
          jsonResponse({
            data: {
              accessToken: 'fresh-token',
              expiresIn: 900,
              user: {
                id: 'user-1',
                email: 'user@example.com',
                fullName: 'Тест Пользователь',
                phone: null,
                role: 'ORGANIZER',
                status: 'ACTIVE',
                verifiedAt: null,
                createdAt: '2026-01-01T00:00:00.000Z',
                version: 1,
                supplier: null,
              },
            },
          }),
        );
      }
      resourceCalls += 1;
      return Promise.resolve(
        jsonResponse(
          { error: { code: 'UNAUTHENTICATED', message: 'Требуется вход', traceId: 'trace-2' } },
          401,
        ),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/api/users/me')).rejects.toMatchObject({ status: 401 });
    expect(resourceCalls).toBe(2);
    expect(refreshCount).toBe(1);
    expect(expiredHandler).toHaveBeenCalledTimes(1);
  });

  it('clears the session when refresh fails', async () => {
    const expiredHandler = vi.fn();
    setSessionExpiredHandler(expiredHandler);
    const fetchMock = vi.fn<typeof fetch>((input) => {
      const url = requestUrl(input);
      if (url.endsWith('/api/auth/refresh')) {
        return Promise.resolve(
          jsonResponse(
            { error: { code: 'SESSION_EXPIRED', message: 'Сессия истекла', traceId: 'trace-3' } },
            401,
          ),
        );
      }
      return Promise.resolve(
        jsonResponse(
          { error: { code: 'SESSION_EXPIRED', message: 'Сессия истекла', traceId: 'trace-3' } },
          401,
        ),
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/api/users/me')).rejects.toMatchObject({ status: 401 });
    expect(expiredHandler).toHaveBeenCalledTimes(1);
  });

  it('sends CSRF header and no body for logout', async () => {
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(jsonResponse({ data: { ok: true } })),
    );
    vi.stubGlobal('fetch', fetchMock);
    setAccessToken('access-token');

    await apiRequest('/api/auth/logout', { method: 'POST' });

    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    if (call === undefined) {
      return;
    }
    const init = call[1];
    const headers = new Headers(init?.headers);
    expect(headers.get('x-csrf-guard')).toBe('1');
    expect(headers.get('authorization')).toBe('Bearer access-token');
    expect(init?.credentials).toBe('include');
    expect(init?.body).toBeUndefined();
  });
});
