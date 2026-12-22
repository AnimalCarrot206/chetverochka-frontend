import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { POLL_INTERVAL_MS } from '@/shared/lib/polling';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './notificationApi';
import type { NotificationListParams } from '../model/types';

export function notificationsQueryKey(userId: string | null, params: NotificationListParams = {}) {
  return [
    'notifications',
    userId ?? 'anonymous',
    params.unread ?? 'all',
    params.page ?? 1,
    params.pageSize ?? 20,
  ] as const;
}

export function useNotificationsQuery(userId: string | null, params: NotificationListParams = {}) {
  return useQuery({
    queryKey: notificationsQueryKey(userId, params),
    queryFn: ({ signal }) => getNotifications(params, signal),
    enabled: userId !== null,
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

function useInvalidateNotifications(userId: string | null) {
  const queryClient = useQueryClient();
  return (): void => {
    void queryClient.invalidateQueries({
      queryKey: ['notifications', userId ?? 'anonymous'],
    });
    void queryClient.invalidateQueries({
      queryKey: ['dashboard', userId ?? 'anonymous'],
    });
  };
}

export function useMarkNotificationRead(userId: string | null) {
  const invalidate = useInvalidateNotifications(userId);
  return useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: invalidate,
  });
}

export function useMarkAllNotificationsRead(userId: string | null) {
  const invalidate = useInvalidateNotifications(userId);
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: invalidate,
  });
}
