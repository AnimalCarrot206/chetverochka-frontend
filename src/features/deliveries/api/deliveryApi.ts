import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type Parcel = components['schemas']['ParcelDto'];
export type Issue = components['schemas']['IssueDto'];
export type CreateIssueInput = components['schemas']['CreateIssueDto'];
export type ResolveIssueInput = components['schemas']['ResolveIssueDto'];
export type ReadyOrderInput = components['schemas']['ReadyOrderDto'];
export type ReadyOrderResponse = components['schemas']['OrderWithParcelsResponseDto'];
export type FreeOrdersResponse = components['schemas']['FreeOrdersResponseDto'];
export type ReleaseOrderResponse = components['schemas']['ReleaseOrderResponseDto'];
export type DeliveryRouteResponse = components['schemas']['DeliveryRouteResponseDto'];
export type DeliveryStop = components['schemas']['DeliveryStopDto'];
export type ParcelResponse = components['schemas']['ParcelResponseDto'];
export type ParcelListResponse = components['schemas']['ParcelListResponseDto'];
export type OrderResponse = components['schemas']['OrderResponseDto'];

export interface FreeOrdersParams {
  q?: string;
  page?: number;
  pageSize?: number;
}

export function getFreeOrders(
  params: FreeOrdersParams = {},
  signal?: AbortSignal,
): Promise<FreeOrdersResponse> {
  return apiRequest<FreeOrdersResponse>('/api/orders/free', {
    method: 'GET',
    signal,
    query: { q: params.q, page: params.page, pageSize: params.pageSize },
  });
}

export function packOrder(oid: string, body: { version: number }): Promise<OrderResponse> {
  return apiRequest<OrderResponse>('/api/orders/{oid}/pack', {
    method: 'POST',
    pathParams: { oid },
    body,
  });
}

export function readyOrder(oid: string, body: ReadyOrderInput): Promise<ReadyOrderResponse> {
  return apiRequest<ReadyOrderResponse>('/api/orders/{oid}/ready', {
    method: 'POST',
    pathParams: { oid },
    body,
  });
}

export function claimOrder(oid: string, body: { version: number }): Promise<OrderResponse> {
  return apiRequest<OrderResponse>('/api/orders/{oid}/claim', {
    method: 'POST',
    pathParams: { oid },
    body,
  });
}

export function releaseOrder(
  oid: string,
  body: { version: number },
): Promise<ReleaseOrderResponse> {
  return apiRequest<ReleaseOrderResponse>('/api/orders/{oid}/release', {
    method: 'POST',
    pathParams: { oid },
    body,
  });
}

export function getDeliveryRoute(signal?: AbortSignal): Promise<DeliveryRouteResponse> {
  return apiRequest<DeliveryRouteResponse>('/api/deliveries/route', {
    method: 'GET',
    signal,
  });
}

export function getOrderParcels(oid: string, signal?: AbortSignal): Promise<ParcelListResponse> {
  return apiRequest<ParcelListResponse>('/api/orders/{oid}/parcels', {
    method: 'GET',
    pathParams: { oid },
    signal,
  });
}

export function getParcel(id: string, signal?: AbortSignal): Promise<ParcelResponse> {
  return apiRequest<ParcelResponse>('/api/parcels/{id}', {
    method: 'GET',
    pathParams: { id },
    signal,
  });
}

export function pickupParcel(id: string, body: { version: number }): Promise<ParcelResponse> {
  return apiRequest<ParcelResponse>('/api/parcels/{id}/pickup', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function deliverParcel(id: string, body: { version: number }): Promise<ParcelResponse> {
  return apiRequest<ParcelResponse>('/api/parcels/{id}/deliver', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function acceptParcel(id: string, body: { version: number }): Promise<ParcelResponse> {
  return apiRequest<ParcelResponse>('/api/parcels/{id}/accept', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function createParcelIssue(
  parcelId: string,
  body: CreateIssueInput,
): Promise<ParcelResponse> {
  return apiRequest<ParcelResponse>('/api/parcels/{id}/issues', {
    method: 'POST',
    pathParams: { id: parcelId },
    body,
  });
}

export function resolveIssue(issueId: string, body: ResolveIssueInput): Promise<ParcelResponse> {
  return apiRequest<ParcelResponse>('/api/issues/{id}/resolve', {
    method: 'POST',
    pathParams: { id: issueId },
    body,
  });
}
