import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type Invitation = components['schemas']['InvitationDto'];
export type InvitationItem = components['schemas']['InvitationItemDto'];
export type Offer = components['schemas']['OfferDto'];
export type InvitationListResponse = components['schemas']['InvitationListResponseDto'];
export type InvitationResponse = components['schemas']['InvitationResponseDto'];
export type CreateInvitationsResponse = components['schemas']['CreateInvitationsResponseDto'];
export type CreateInvitationsInput = components['schemas']['CreateInvitationsDto'];
export type RespondInvitationInput = components['schemas']['RespondInvitationDto'];
export type DeclineInvitationInput = components['schemas']['DeclineInvitationDto'];

export interface RequestInvitationsParams {
  round?: number;
  page?: number;
  pageSize?: number;
}

export interface InvitationsParams {
  status?: string;
  page?: number;
  pageSize?: number;
}

export function createInvitations(
  rid: string,
  body: CreateInvitationsInput,
): Promise<CreateInvitationsResponse> {
  return apiRequest<CreateInvitationsResponse>('/api/requests/{rid}/invitations', {
    method: 'POST',
    pathParams: { rid },
    body,
  });
}

export function getRequestInvitations(
  rid: string,
  params: RequestInvitationsParams,
  signal?: AbortSignal,
): Promise<InvitationListResponse> {
  return apiRequest<InvitationListResponse>('/api/requests/{rid}/invitations', {
    method: 'GET',
    pathParams: { rid },
    signal,
    query: {
      round: params.round,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function getInvitations(
  params: InvitationsParams,
  signal?: AbortSignal,
): Promise<InvitationListResponse> {
  return apiRequest<InvitationListResponse>('/api/invitations', {
    method: 'GET',
    signal,
    query: {
      status: params.status,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function getInvitation(id: string, signal?: AbortSignal): Promise<InvitationResponse> {
  return apiRequest<InvitationResponse>('/api/invitations/{id}', {
    method: 'GET',
    pathParams: { id },
    signal,
  });
}

export function respondInvitation(
  id: string,
  body: RespondInvitationInput,
): Promise<InvitationResponse> {
  return apiRequest<InvitationResponse>('/api/invitations/{id}/respond', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}

export function declineInvitation(
  id: string,
  body: DeclineInvitationInput,
): Promise<InvitationResponse> {
  return apiRequest<InvitationResponse>('/api/invitations/{id}/decline', {
    method: 'POST',
    pathParams: { id },
    body,
  });
}
