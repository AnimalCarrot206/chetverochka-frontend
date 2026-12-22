import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import { eventQueryKey } from '@/features/events/api/eventQueries';
import { revisionsQueryKey } from '@/features/offers/api/offerQueries';
import { requestQueryKey } from '@/features/requests/api/requestQueries';
import {
  approveRequest,
  rejectRequest,
  reopenRequest,
  type ApproveRequestInput,
  type RejectRequestInput,
  type ReopenRequestInput,
} from './approvalApi';

function useInvalidateAfterDecision(requestId: string, eventId?: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const queryClient = useQueryClient();
  return (): void => {
    void queryClient.invalidateQueries({ queryKey: requestQueryKey(userId, requestId) });
    void queryClient.invalidateQueries({ queryKey: revisionsQueryKey(userId, requestId) });
    void queryClient.invalidateQueries({
      queryKey: ['request-history', userId ?? 'anonymous', requestId],
    });
    void queryClient.invalidateQueries({ queryKey: ['requests', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['free-requests', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications', userId ?? 'anonymous'] });
    if (eventId !== undefined) {
      void queryClient.invalidateQueries({ queryKey: eventQueryKey(userId, eventId) });
      void queryClient.invalidateQueries({ queryKey: ['events', userId ?? 'anonymous'] });
    }
  };
}

export function useApproveRequest(requestId: string, eventId?: string) {
  const invalidate = useInvalidateAfterDecision(requestId, eventId);
  return useMutation({
    mutationFn: (body: ApproveRequestInput) => approveRequest(requestId, body),
    onSuccess: invalidate,
  });
}

export function useRejectRequest(requestId: string, eventId?: string) {
  const invalidate = useInvalidateAfterDecision(requestId, eventId);
  return useMutation({
    mutationFn: (body: RejectRequestInput) => rejectRequest(requestId, body),
    onSuccess: invalidate,
  });
}

export function useReopenRequest(requestId: string, eventId?: string) {
  const invalidate = useInvalidateAfterDecision(requestId, eventId);
  return useMutation({
    mutationFn: (body: ReopenRequestInput) => reopenRequest(requestId, body),
    onSuccess: invalidate,
  });
}
