import { apiRequest } from '@/shared/api/client';
import type {
  NotificationListParams,
  NotificationListResponse,
  NotificationResponse,
  ReadAllNotificationsResponse,
} from '../model/types';

export function getNotifications(
  params: NotificationListParams,
  signal?: AbortSignal,
): Promise<NotificationListResponse> {
  return apiRequest<NotificationListResponse>('/api/notifications', {
    method: 'GET',
    signal,
    query: {
      unread: params.unread,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function markNotificationRead(id: string): Promise<NotificationResponse> {
  return apiRequest<NotificationResponse>('/api/notifications/{id}/read', {
    method: 'POST',
    pathParams: { id },
  });
}

export function markAllNotificationsRead(): Promise<ReadAllNotificationsResponse> {
  return apiRequest<ReadAllNotificationsResponse>('/api/notifications/read-all', {
    method: 'POST',
  });
}
