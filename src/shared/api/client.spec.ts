import { describe, expect, it } from 'vitest';
import { ApiError, parseApiError } from './client';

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
});
