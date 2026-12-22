import { ApiError } from '@/shared/api/client';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getServerFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) {
    return {};
  }
  const result: Record<string, string> = {};
  const collect = (value: unknown): void => {
    if (!Array.isArray(value)) {
      return;
    }
    for (const item of value) {
      if (
        isRecord(item) &&
        typeof item.field === 'string' &&
        typeof item.reason === 'string' &&
        item.reason.trim() !== ''
      ) {
        result[item.field] = item.reason;
      }
    }
  };

  if (error.details !== undefined) {
    collect(error.details.fields);
    const nested = error.details.details;
    if (isRecord(nested)) {
      collect(nested.fields);
    }
  }

  return result;
}

export function errorToMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return 'Не удалось связаться с сервером. Проверьте подключение и попробуйте ещё раз.';
}

export interface LoginAccountIssue {
  code: 'ACCOUNT_PENDING' | 'ACCOUNT_BLOCKED' | 'EMAIL_UNVERIFIED';
  email: string;
}

export function getLoginAccountIssue(error: unknown, email: string): LoginAccountIssue | null {
  if (!(error instanceof ApiError) || error.status !== 403) {
    return null;
  }
  if (
    error.code === 'ACCOUNT_PENDING' ||
    error.code === 'ACCOUNT_BLOCKED' ||
    error.code === 'EMAIL_UNVERIFIED'
  ) {
    return { code: error.code, email };
  }
  return null;
}
