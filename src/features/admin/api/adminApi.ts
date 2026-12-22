import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type AdminUser = components['schemas']['AdminUserDto'];
export type AdminUserListResponse = components['schemas']['AdminUserListResponseDto'];
export type AdminUserResponse = components['schemas']['AdminUserResponseDto'];
export type ReasonVersionRequest = components['schemas']['ReasonVersionDto'];
export type VersionRequest = components['schemas']['VersionDto'];
export type AuditEntry = components['schemas']['AuditDto'];
export type AuditListResponse = components['schemas']['AuditListResponseDto'];

export interface AdminAuditParams {
  entity?: string;
  entityId?: string;
  actorId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
  sort?: 'id' | 'createdAt' | 'entity' | 'entityId' | 'actorId' | 'action';
  direction?: 'asc' | 'desc';
}

export function getAdminAudit(
  params: AdminAuditParams,
  signal?: AbortSignal,
): Promise<AuditListResponse> {
  return apiRequest<AuditListResponse>('/api/admin/audit', {
    method: 'GET',
    signal,
    query: {
      entity: params.entity,
      entityId: params.entityId,
      actorId: params.actorId,
      from: params.from,
      to: params.to,
      page: params.page,
      pageSize: params.pageSize,
      sort: params.sort,
      direction: params.direction,
    },
  });
}

export interface AdminUsersParams {
  role?: string;
  status?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export function getAdminUsers(
  params: AdminUsersParams,
  signal?: AbortSignal,
): Promise<AdminUserListResponse> {
  return apiRequest<AdminUserListResponse>('/api/admin/users', {
    method: 'GET',
    signal,
    query: {
      role: params.role,
      status: params.status,
      q: params.q,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function approveAdminUser(id: string, body: VersionRequest): Promise<AdminUserResponse> {
  return apiRequest<AdminUserResponse>('/api/admin/users/{id}/approve', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function rejectAdminUser(
  id: string,
  body: ReasonVersionRequest,
): Promise<AdminUserResponse> {
  return apiRequest<AdminUserResponse>('/api/admin/users/{id}/reject', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function blockAdminUser(id: string, body: ReasonVersionRequest): Promise<AdminUserResponse> {
  return apiRequest<AdminUserResponse>('/api/admin/users/{id}/block', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function unblockAdminUser(id: string, body: VersionRequest): Promise<AdminUserResponse> {
  return apiRequest<AdminUserResponse>('/api/admin/users/{id}/unblock', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}
