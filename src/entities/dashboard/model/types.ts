import type { components } from '@/shared/api/generated';

export type DashboardData = components['schemas']['DashboardDataDto'];
export type DashboardResponse = components['schemas']['DashboardResponseDto'];
export type DashboardCounter = components['schemas']['DashboardCounterDto'];
export type DashboardTask = components['schemas']['DashboardTaskDto'];
export type DashboardRecent = components['schemas']['DashboardRecentDto'];
export type DashboardSpending = components['schemas']['DashboardSpendingDto'];

export interface DashboardParams {
  from?: string;
  to?: string;
  eventId?: string;
}
