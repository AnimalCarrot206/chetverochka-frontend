import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type Order = components['schemas']['OrderDto'];
export type OrderLine = components['schemas']['OrderLineDto'];
export type CreateOrdersInput = components['schemas']['CreateOrdersDto'];
export type CreateOrdersResponse = components['schemas']['CreateOrdersResponseDto'];
export type OrderListResponse = components['schemas']['OrderListResponseDto'];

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
