import type { components } from '@/shared/api/generated';

export type User = components['schemas']['UserDto'];
export type UserRole = User['role'];
export type AccountStatus = User['status'];
export type RegistrationRole = components['schemas']['RegisterDto']['role'];

export const ROLE_LABELS: Record<UserRole, string> = {
  ORGANIZER: 'Организатор',
  PURCHASER: 'Закупщик',
  SUPPLIER: 'Поставщик',
  COURIER: 'Курьер',
  ADMIN: 'Администратор',
};

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  UNVERIFIED: 'Почта не подтверждена',
  PENDING: 'Ожидает одобрения',
  ACTIVE: 'Активна',
  REJECTED: 'Отклонена',
  BLOCKED: 'Заблокирована',
};

export function userQueryKey(userId: string | null | undefined) {
  return ['user', userId ?? 'anonymous'] as const;
}
