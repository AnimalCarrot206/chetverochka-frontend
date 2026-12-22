import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type ApproveRequestInput = components['schemas']['ApproveRequestDto'];
export type RejectRequestInput = components['schemas']['RejectRequestDto'];
export type ReopenRequestInput = components['schemas']['ReopenRequestDto'];
export type ApprovalResponse = components['schemas']['RequestResponseDto'];

export function approveRequest(rid: string, body: ApproveRequestInput): Promise<ApprovalResponse> {
  return apiRequest<ApprovalResponse>('/api/requests/{rid}/approve', {
    method: 'POST',
    pathParams: { rid },
    body,
  });
}

export function rejectRequest(rid: string, body: RejectRequestInput): Promise<ApprovalResponse> {
  return apiRequest<ApprovalResponse>('/api/requests/{rid}/reject', {
    method: 'POST',
    pathParams: { rid },
    body,
  });
}

export function reopenRequest(rid: string, body: ReopenRequestInput): Promise<ApprovalResponse> {
  return apiRequest<ApprovalResponse>('/api/requests/{rid}/reopen', {
    method: 'POST',
    pathParams: { rid },
    body,
  });
}
