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
export type Comparison = components['schemas']['ComparisonDto'];
export type ComparisonItem = components['schemas']['ComparisonItemDto'];
export type ComparisonOffer = components['schemas']['ComparisonOfferDto'];
export type ComparisonResponse = components['schemas']['ComparisonResponseDto'];
export type EstimateResult = components['schemas']['EstimateResultDto'];
export type EstimateResponse = components['schemas']['EstimateResponseDto'];
export type EstimateInput = components['schemas']['EstimateDto'];
export type ReviewInput = components['schemas']['ReviewDto'];
export type ReviewResponse = components['schemas']['ReviewResponseDto'];
export type Revision = components['schemas']['RevisionDto'];
export type RevisionListResponse = components['schemas']['RevisionListResponseDto'];
export type RevisionResponse = components['schemas']['RevisionResponseDto'];
export type Snapshot = components['schemas']['SnapshotDto'];
export type SnapshotGroup = components['schemas']['SnapshotGroupDto'];
export type SnapshotLine = components['schemas']['SnapshotLineDto'];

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

export function getComparison(rid: string, signal?: AbortSignal): Promise<ComparisonResponse> {
  return apiRequest<ComparisonResponse>('/api/requests/{rid}/comparison', {
    method: 'GET',
    pathParams: { rid },
    signal,
  });
}

export function estimateOffers(rid: string, body: EstimateInput): Promise<EstimateResponse> {
  return apiRequest<EstimateResponse>('/api/requests/{rid}/estimate', {
    method: 'POST',
    pathParams: { rid },
    body,
  });
}

export function submitReview(rid: string, body: ReviewInput): Promise<ReviewResponse> {
  return apiRequest<ReviewResponse>('/api/requests/{rid}/review', {
    method: 'POST',
    pathParams: { rid },
    body,
  });
}

export interface RevisionsParams {
  page?: number;
  pageSize?: number;
}

export function getRevisions(
  rid: string,
  params: RevisionsParams,
  signal?: AbortSignal,
): Promise<RevisionListResponse> {
  return apiRequest<RevisionListResponse>('/api/requests/{rid}/revisions', {
    method: 'GET',
    pathParams: { rid },
    signal,
    query: {
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function getRevision(
  rid: string,
  revisionId: string,
  signal?: AbortSignal,
): Promise<RevisionResponse> {
  return apiRequest<RevisionResponse>('/api/requests/{rid}/revisions/{id}', {
    method: 'GET',
    pathParams: { rid, id: revisionId },
    signal,
  });
}
