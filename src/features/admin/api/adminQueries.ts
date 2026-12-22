import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import { POLL_INTERVAL_MS } from '@/shared/lib/polling';
import {
  approveAdminUser,
  blockAdminUser,
  getAdminAudit,
  getAdminUsers,
  rejectAdminUser,
  unblockAdminUser,
  type AdminAuditParams,
  type AdminUsersParams,
} from '../api/adminApi';

export function adminUsersQueryKey(params: AdminUsersParams) {
  return [
    'admin',
    'users',
    params.role ?? '',
    params.status ?? '',
    params.q ?? '',
    params.page ?? 1,
    params.pageSize ?? 20,
  ] as const;
}

export function useAdminUsersQuery(params: AdminUsersParams) {
  return useQuery({
    queryKey: adminUsersQueryKey(params),
    queryFn: ({ signal }) => getAdminUsers(params, signal),
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function adminAuditQueryKey(params: AdminAuditParams) {
  return [
    'admin',
    'audit',
    params.entity ?? '',
    params.entityId ?? '',
    params.actorId ?? '',
    params.from ?? '',
    params.to ?? '',
    params.page ?? 1,
    params.pageSize ?? 20,
    params.sort ?? 'createdAt',
    params.direction ?? 'desc',
  ] as const;
}

export function useAdminAuditQuery(params: AdminAuditParams) {
  return useQuery({
    queryKey: adminAuditQueryKey(params),
    queryFn: ({ signal }) => getAdminAudit(params, signal),
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export type AdminUserAction =
  | { type: 'approve'; id: string; version: number }
  | { type: 'reject'; id: string; version: number; reason: string }
  | { type: 'block'; id: string; version: number; reason: string }
  | { type: 'unblock'; id: string; version: number };

export function useAdminUserAction() {
  const queryClient = useQueryClient();
  const auth = useAuth();
  const actorId = auth.user?.id ?? null;

  return useMutation({
    mutationFn: (action: AdminUserAction) => {
      switch (action.type) {
        case 'approve':
          return approveAdminUser(action.id, { version: action.version });
        case 'reject':
          return rejectAdminUser(action.id, {
            version: action.version,
            reason: action.reason,
          });
        case 'block':
          return blockAdminUser(action.id, {
            version: action.version,
            reason: action.reason,
          });
        case 'unblock':
          return unblockAdminUser(action.id, { version: action.version });
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({
        queryKey: ['dashboard', actorId ?? 'anonymous'],
      });
    },
  });
}
