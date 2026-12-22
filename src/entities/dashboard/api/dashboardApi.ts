import { apiRequest } from '@/shared/api/client';
import type { DashboardParams, DashboardResponse } from '../model/types';

export function getDashboard(
  params: DashboardParams = {},
  signal?: AbortSignal,
): Promise<DashboardResponse> {
  return apiRequest<DashboardResponse>('/api/dashboard', {
    method: 'GET',
    signal,
    query: {
      from: params.from,
      to: params.to,
      eventId: params.eventId,
    },
  });
}
