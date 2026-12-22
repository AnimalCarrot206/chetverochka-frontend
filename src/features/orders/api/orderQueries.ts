import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import { eventQueryKey } from '@/features/events/api/eventQueries';
import { revisionsQueryKey } from '@/features/offers/api/offerQueries';
import { requestQueryKey } from '@/features/requests/api/requestQueries';
import {
  createOrders,
  getOrder,
  getOrders,
  payOrder,
  type CreateOrdersInput,
  type OrdersParams,
  type PayOrderInput,
  type PayOrderResponse,
} from './orderApi';

export function ordersQueryKey(userId: string | null, params: OrdersParams) {
  return [
    'orders',
    userId ?? 'anonymous',
    params.requestId ?? '',
    params.status ?? '',
    params.from ?? '',
    params.to ?? '',
    params.page ?? 1,
    params.pageSize ?? 20,
  ] as const;
}

export function useOrdersQuery(params: OrdersParams) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: ordersQueryKey(userId, params),
    queryFn: ({ signal }) => getOrders(params, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function orderQueryKey(userId: string | null, orderId: string) {
  return ['order', userId ?? 'anonymous', orderId] as const;
}

export function useOrderQuery(orderId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: orderQueryKey(userId, orderId),
    queryFn: ({ signal }) => getOrder(orderId, signal),
    enabled: userId !== null && orderId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function usePayOrder(orderId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const queryClient = useQueryClient();
  return useMutation<PayOrderResponse, Error, PayOrderInput & { idempotencyKey: string }>({
    mutationFn: ({ idempotencyKey, ...body }: PayOrderInput & { idempotencyKey: string }) =>
      payOrder(orderId, body, idempotencyKey),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: orderQueryKey(userId, orderId) });
      void queryClient.invalidateQueries({ queryKey: ['orders', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', userId ?? 'anonymous'] });
    },
  });
}

export function useCreateOrders(requestId: string, eventId?: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateOrdersInput) => createOrders(requestId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: requestQueryKey(userId, requestId) });
      void queryClient.invalidateQueries({ queryKey: revisionsQueryKey(userId, requestId) });
      void queryClient.invalidateQueries({ queryKey: ['orders', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({
        queryKey: ['request-history', userId ?? 'anonymous', requestId],
      });
      void queryClient.invalidateQueries({ queryKey: ['requests', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', userId ?? 'anonymous'] });
      if (eventId !== undefined) {
        void queryClient.invalidateQueries({ queryKey: eventQueryKey(userId, eventId) });
        void queryClient.invalidateQueries({ queryKey: ['events', userId ?? 'anonymous'] });
      }
    },
  });
}
