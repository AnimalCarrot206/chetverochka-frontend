import type { components } from '@/shared/api/generated';

export type NotificationItem = components['schemas']['NotificationDto'];
export type NotificationListResponse = components['schemas']['NotificationListResponseDto'];
export type NotificationResponse = components['schemas']['NotificationResponseDto'];
export type ReadAllNotificationsResponse = components['schemas']['ReadAllNotificationsResponseDto'];

export interface NotificationListParams {
  unread?: boolean;
  page?: number;
  pageSize?: number;
}
