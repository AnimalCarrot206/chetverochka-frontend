import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import { orderQueryKey } from '@/features/orders/api/orderQueries';
import {
  acceptParcel,
  claimOrder,
  createParcelIssue,
  deliverParcel,
  getDeliveryRoute,
  getFreeOrders,
  getOrderParcels,
  packOrder,
  pickupParcel,
  readyOrder,
  releaseOrder,
  resolveIssue,
  type CreateIssueInput,
  type FreeOrdersParams,
  type ReadyOrderInput,
} from './deliveryApi';

export function freeOrdersQueryKey(userId: string | null, q: string) {
  return ['orders-free', userId ?? 'anonymous', q] as const;
}

export function deliveryRouteQueryKey(userId: string | null) {
  return ['delivery-route', userId ?? 'anonymous'] as const;
}

export function orderParcelsQueryKey(userId: string | null, orderId: string) {
  return ['order-parcels', userId ?? 'anonymous', orderId] as const;
}

function useUserId(): string | null {
  const auth = useAuth();
  return auth.user?.id ?? null;
}

function useInvalidateDeliveries() {
  const userId = useUserId();
  const queryClient = useQueryClient();
  return {
    all: () => {
      void queryClient.invalidateQueries({ queryKey: ['orders', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['orders-free', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['delivery-route', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['order-parcels', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['order', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['requests', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['request', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['request-history', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', userId ?? 'anonymous'] });
    },
  };
}

export function useFreeOrdersQuery(q: string) {
  const userId = useUserId();
  const params: FreeOrdersParams = { pageSize: 50, ...(q.trim() === '' ? {} : { q: q.trim() }) };
  return useQuery({
    queryKey: freeOrdersQueryKey(userId, q.trim()),
    queryFn: ({ signal }) => getFreeOrders(params, signal),
    enabled: userId !== null,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useDeliveryRouteQuery() {
  const userId = useUserId();
  return useQuery({
    queryKey: deliveryRouteQueryKey(userId),
    queryFn: ({ signal }) => getDeliveryRoute(signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useOrderParcelsQuery(orderId: string, enabled = true) {
  const userId = useUserId();
  return useQuery({
    queryKey: orderParcelsQueryKey(userId, orderId),
    queryFn: ({ signal }) => getOrderParcels(orderId, signal),
    enabled: userId !== null && orderId !== '' && enabled,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function usePackOrder(orderId: string) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: (body: { version: number }) => packOrder(orderId, body),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKey(userId, orderId) });
      invalidate.all();
    },
  });
}

export function useReadyOrder(orderId: string) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: (body: ReadyOrderInput) => readyOrder(orderId, body),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKey(userId, orderId) });
      invalidate.all();
    },
  });
}

export function useClaimOrder() {
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: ({ orderId, version }: { orderId: string; version: number }) =>
      claimOrder(orderId, { version }),
    retry: false,
    onSuccess: () => {
      invalidate.all();
    },
  });
}

export function useReleaseOrder() {
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: ({ orderId, version }: { orderId: string; version: number }) =>
      releaseOrder(orderId, { version }),
    retry: false,
    onSuccess: () => {
      invalidate.all();
    },
  });
}

export function usePickupParcel() {
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: (params: { parcelId: string; version: number; orderId?: string }) =>
      pickupParcel(params.parcelId, { version: params.version }),
    retry: false,
    onSuccess: () => {
      invalidate.all();
    },
  });
}

export function useDeliverParcel() {
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: (params: { parcelId: string; version: number; orderId?: string }) =>
      deliverParcel(params.parcelId, { version: params.version }),
    retry: false,
    onSuccess: () => {
      invalidate.all();
    },
  });
}

export function useAcceptParcel() {
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: (params: { parcelId: string; version: number; orderId?: string }) =>
      acceptParcel(params.parcelId, { version: params.version }),
    retry: false,
    onSuccess: () => {
      invalidate.all();
    },
  });
}

export function useCreateIssue() {
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: (params: { parcelId: string; orderId?: string } & CreateIssueInput) =>
      createParcelIssue(params.parcelId, {
        version: params.version,
        kind: params.kind,
        comment: params.comment,
      }),
    retry: false,
    onSuccess: () => {
      invalidate.all();
    },
  });
}

export function useResolveIssue() {
  const invalidate = useInvalidateDeliveries();
  return useMutation({
    mutationFn: (params: { issueId: string; version: number; resolution: string }) =>
      resolveIssue(params.issueId, { version: params.version, resolution: params.resolution }),
    retry: false,
    onSuccess: () => {
      invalidate.all();
    },
  });
}
