import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type RequestSummary = components['schemas']['RequestDto'];
export type RequestCard = components['schemas']['RequestCardDto'];
export type RequestItem = components['schemas']['RequestItemDto'];
export type QueueRequest = components['schemas']['QueueRequestDto'];
export type CommentItem = components['schemas']['CommentDto'];
export type HistoryEntry = components['schemas']['HistoryEntryDto'];
export type RequestResponse = components['schemas']['RequestResponseDto'];
export type RequestListResponse = components['schemas']['RequestListResponseDto'];
export type QueueRequestListResponse = components['schemas']['QueueRequestListResponseDto'];
export type CommentListResponse = components['schemas']['CommentListResponseDto'];
export type CommentResponse = components['schemas']['CommentResponseDto'];
export type HistoryListResponse = components['schemas']['HistoryListResponseDto'];
export type CreateRequestInput = components['schemas']['CreateRequestDto'];
export type UpdateRequestInput = components['schemas']['UpdateRequestDto'];
export type CreateItemInput = components['schemas']['CreateItemDto'];
export type UpdateItemInput = components['schemas']['UpdateItemDto'];
export type RequestStatus = RequestSummary['status'];

export interface RequestsParams {
  eventId?: string;
  status?: string;
  purchaserId?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  sort?: string;
  direction?: string;
}

export interface FreeRequestsParams {
  q?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
  sort?: string;
  direction?: string;
}

export interface PageParams {
  page?: number;
  pageSize?: number;
}

export function getRequests(
  params: RequestsParams,
  signal?: AbortSignal,
): Promise<RequestListResponse> {
  return apiRequest<RequestListResponse>('/api/requests', {
    method: 'GET',
    signal,
    query: {
      eventId: params.eventId,
      status: params.status,
      purchaserId: params.purchaserId,
      from: params.from,
      to: params.to,
      q: params.q,
      page: params.page,
      pageSize: params.pageSize,
      sort: params.sort,
      direction: params.direction,
    },
  });
}

export function getFreeRequests(
  params: FreeRequestsParams,
  signal?: AbortSignal,
): Promise<QueueRequestListResponse> {
  return apiRequest<QueueRequestListResponse>('/api/requests/free', {
    method: 'GET',
    signal,
    query: {
      q: params.q,
      from: params.from,
      to: params.to,
      page: params.page,
      pageSize: params.pageSize,
      sort: params.sort,
      direction: params.direction,
    },
  });
}

export function getRequest(rid: string, signal?: AbortSignal): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}', {
    method: 'GET',
    pathParams: { rid },
    signal,
  });
}

export function createRequest(body: CreateRequestInput): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests', { method: 'POST', body });
}

export function updateRequest(rid: string, body: UpdateRequestInput): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}', {
    method: 'PATCH',
    pathParams: { rid },
    body,
  });
}

export function deleteRequest(rid: string, version: number): Promise<undefined> {
  return apiRequest<undefined>('/api/requests/{rid}', {
    method: 'DELETE',
    pathParams: { rid },
    query: { version },
  });
}

export function addItem(rid: string, body: CreateItemInput): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}/items', {
    method: 'POST',
    pathParams: { rid },
    body,
  });
}

export function updateItem(
  rid: string,
  itemId: string,
  body: UpdateItemInput,
): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}/items/{id}', {
    method: 'PATCH',
    pathParams: { rid, id: itemId },
    body,
  });
}

export function deleteItem(rid: string, itemId: string, version: number): Promise<undefined> {
  return apiRequest<undefined>('/api/requests/{rid}/items/{id}', {
    method: 'DELETE',
    pathParams: { rid, id: itemId },
    query: { version },
  });
}

export interface ImportItemsInput {
  version: number;
  allowDuplicate?: boolean;
  file: File;
}

export function importItems(rid: string, input: ImportItemsInput): Promise<RequestResponse> {
  const formData = new FormData();
  formData.append('version', String(input.version));
  if (input.allowDuplicate !== undefined) {
    formData.append('allowDuplicate', String(input.allowDuplicate));
  }
  formData.append('file', input.file);
  return apiRequest<RequestResponse>('/api/requests/{rid}/import', {
    method: 'POST',
    pathParams: { rid },
    body: formData,
  });
}

export function submitRequest(rid: string, version: number): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}/submit', {
    method: 'POST',
    pathParams: { rid },
    body: { version },
  });
}

export function claimRequest(rid: string, version: number): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}/claim', {
    method: 'POST',
    pathParams: { rid },
    body: { version },
  });
}

export function nextRoundRequest(
  rid: string,
  version: number,
  reason: string,
): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}/next-round', {
    method: 'POST',
    pathParams: { rid },
    body: { version, reason },
  });
}

export function cancelRequest(
  rid: string,
  version: number,
  reason: string,
): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}/cancel', {
    method: 'POST',
    pathParams: { rid },
    body: { version, reason },
  });
}

export function archiveRequest(rid: string, version: number): Promise<RequestResponse> {
  return apiRequest<RequestResponse>('/api/requests/{rid}/archive', {
    method: 'POST',
    pathParams: { rid },
    body: { version },
  });
}

export function getComments(
  rid: string,
  params: PageParams,
  signal?: AbortSignal,
): Promise<CommentListResponse> {
  return apiRequest<CommentListResponse>('/api/requests/{rid}/comments', {
    method: 'GET',
    pathParams: { rid },
    signal,
    query: { page: params.page, pageSize: params.pageSize },
  });
}

export function createComment(rid: string, text: string): Promise<CommentResponse> {
  return apiRequest<CommentResponse>('/api/requests/{rid}/comments', {
    method: 'POST',
    pathParams: { rid },
    body: { text },
  });
}

export function getHistory(
  rid: string,
  params: PageParams,
  signal?: AbortSignal,
): Promise<HistoryListResponse> {
  return apiRequest<HistoryListResponse>('/api/requests/{rid}/history', {
    method: 'GET',
    pathParams: { rid },
    signal,
    query: { page: params.page, pageSize: params.pageSize },
  });
}
