import { useMutation, useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import { POLL_INTERVAL_MS } from '@/shared/lib/polling';
import {
  exportReportsRequests,
  getReportsRequests,
  type ReportsExportParams,
  type ReportsParams,
} from './reportApi';

export function reportsQueryKey(userId: string | null, params: ReportsParams) {
  return [
    'reports',
    'requests',
    userId ?? 'anonymous',
    params.from,
    params.to,
    params.eventId ?? '',
    params.status ?? '',
    params.purchaserId ?? '',
    params.closedOnly === true ? 'closed' : '',
    params.page ?? 1,
    params.pageSize ?? 20,
    params.sort ?? 'createdAt',
    params.direction ?? 'desc',
  ] as const;
}

export function useReportsRequestsQuery(params: ReportsParams) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: reportsQueryKey(userId, params),
    queryFn: ({ signal }) => getReportsRequests(params, signal),
    enabled: userId !== null && params.from !== '' && params.to !== '',
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useReportsExport() {
  return useMutation({
    mutationFn: (params: ReportsExportParams) => exportReportsRequests(params),
  });
}
