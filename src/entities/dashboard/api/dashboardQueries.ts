import { useQuery } from '@tanstack/react-query';
import { POLL_INTERVAL_MS } from '@/shared/lib/polling';
import { getDashboard } from './dashboardApi';
import type { DashboardParams } from '../model/types';

export function dashboardQueryKey(userId: string | null, params: DashboardParams = {}) {
  return [
    'dashboard',
    userId ?? 'anonymous',
    params.from ?? '',
    params.to ?? '',
    params.eventId ?? '',
  ] as const;
}

export function useDashboardQuery(userId: string | null, params: DashboardParams = {}) {
  return useQuery({
    queryKey: dashboardQueryKey(userId, params),
    queryFn: ({ signal }) => getDashboard(params, signal),
    enabled: userId !== null,
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}
