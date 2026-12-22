import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type Order = components['schemas']['OrderDto'];
export type OrderLine = components['schemas']['OrderLineDto'];
export type CreateOrdersInput = components['schemas']['CreateOrdersDto'];
export type CreateOrdersResponse = components['schemas']['CreateOrdersResponseDto'];
export type OrderListResponse = components['schemas']['OrderListResponseDto'];
export type OrderResponse = components['schemas']['OrderResponseDto'];
export type PayOrderInput = components['schemas']['PayOrderDto'];
export type Payment = components['schemas']['PaymentDto'];
export type PayOrderResponse = components['schemas']['PayOrderResponseDto'];

export interface OrdersParams {
  requestId?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export function createOrders(rid: string, body: CreateOrdersInput): Promise<CreateOrdersResponse> {
  return apiRequest<CreateOrdersResponse>('/api/requests/{rid}/orders', {
    method: 'POST',
    pathParams: { rid },
    body,
  });
}

export function getOrders(params: OrdersParams, signal?: AbortSignal): Promise<OrderListResponse> {
  return apiRequest<OrderListResponse>('/api/orders', {
    method: 'GET',
    signal,
    query: {
      requestId: params.requestId,
      status: params.status,
      from: params.from,
      to: params.to,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function getOrder(oid: string, signal?: AbortSignal): Promise<OrderResponse> {
  return apiRequest<OrderResponse>('/api/orders/{oid}', {
    method: 'GET',
    pathParams: { oid },
    signal,
  });
}

export function payOrder(
  oid: string,
  body: PayOrderInput,
  idempotencyKey: string,
): Promise<PayOrderResponse> {
  return apiRequest<PayOrderResponse>('/api/orders/{oid}/pay', {
    method: 'POST',
    pathParams: { oid },
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}
