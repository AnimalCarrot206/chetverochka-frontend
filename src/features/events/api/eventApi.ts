import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type EventItem = components['schemas']['EventDto'];
export type EventListResponse = components['schemas']['EventListResponseDto'];
export type EventResponse = components['schemas']['EventResponseDto'];
export type CreateEventRequest = components['schemas']['CreateEventDto'];
export type UpdateEventRequest = components['schemas']['UpdateEventDto'];
export type EventVersionRequest = components['schemas']['EventVersionDto'];
export type CancelEventRequest = components['schemas']['CancelEventDto'];
export type EventStatus = EventItem['status'];

export interface EventsParams {
  status?: string;
  from?: string;
  to?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export function getEvents(params: EventsParams, signal?: AbortSignal): Promise<EventListResponse> {
  return apiRequest<EventListResponse>('/api/events', {
    method: 'GET',
    signal,
    query: {
      status: params.status,
      from: params.from,
      to: params.to,
      q: params.q,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function getEvent(id: string, signal?: AbortSignal): Promise<EventResponse> {
  return apiRequest<EventResponse>('/api/events/{id}', {
    method: 'GET',
    pathParams: { id },
    signal,
  });
}

export function createEvent(body: CreateEventRequest): Promise<EventResponse> {
  return apiRequest<EventResponse>('/api/events', { method: 'POST', body });
}

export function updateEvent(id: string, body: UpdateEventRequest): Promise<EventResponse> {
  return apiRequest<EventResponse>('/api/events/{id}', {
    method: 'PATCH',
    pathParams: { id },
    body,
  });
}

export function deleteEvent(id: string, version: number): Promise<undefined> {
  return apiRequest<undefined>('/api/events/{id}', {
    method: 'DELETE',
    pathParams: { id },
    query: { version },
  });
}

export function activateEvent(id: string, body: EventVersionRequest): Promise<EventResponse> {
  return apiRequest<EventResponse>('/api/events/{id}/activate', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function completeEvent(id: string, body: EventVersionRequest): Promise<EventResponse> {
  return apiRequest<EventResponse>('/api/events/{id}/complete', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function cancelEvent(id: string, body: CancelEventRequest): Promise<EventResponse> {
  return apiRequest<EventResponse>('/api/events/{id}/cancel', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function archiveEvent(id: string, body: EventVersionRequest): Promise<EventResponse> {
  return apiRequest<EventResponse>('/api/events/{id}/archive', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}
