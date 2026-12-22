import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import { requestQueryKey } from '@/features/requests/api/requestQueries';
import {
  createInvitations,
  declineInvitation,
  estimateOffers,
  getComparison,
  getInvitation,
  getInvitations,
  getRequestInvitations,
  getRevision,
  getRevisions,
  respondInvitation,
  submitReview,
  type CreateInvitationsInput,
  type DeclineInvitationInput,
  type RespondInvitationInput,
  type ReviewInput,
} from './offerApi';

export function requestInvitationsQueryKey(userId: string | null, requestId: string | undefined) {
  return ['request-invitations', userId ?? 'anonymous', requestId ?? 'none'] as const;
}

export function invitationsListQueryKey(userId: string | null, status: string) {
  return ['invitations', userId ?? 'anonymous', status] as const;
}

export function invitationQueryKey(userId: string | null, invitationId: string | undefined) {
  return ['invitation', userId ?? 'anonymous', invitationId ?? 'none'] as const;
}

export function comparisonQueryKey(userId: string | null, requestId: string | undefined) {
  return ['request-comparison', userId ?? 'anonymous', requestId ?? 'none'] as const;
}

export function estimateQueryKey(
  userId: string | null,
  requestId: string | undefined,
  offerIds: readonly string[],
) {
  return [
    'request-estimate',
    userId ?? 'anonymous',
    requestId ?? 'none',
    [...offerIds].sort().join(','),
  ] as const;
}

export function revisionsQueryKey(userId: string | null, requestId: string | undefined) {
  return ['request-revisions', userId ?? 'anonymous', requestId ?? 'none'] as const;
}

export function revisionQueryKey(
  userId: string | null,
  requestId: string | undefined,
  revisionId: string | undefined,
) {
  return [
    'request-revision',
    userId ?? 'anonymous',
    requestId ?? 'none',
    revisionId ?? 'none',
  ] as const;
}

export function useRequestInvitationsQuery(requestId: string | undefined) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: requestInvitationsQueryKey(userId, requestId),
    queryFn: ({ signal }) =>
      getRequestInvitations(requestId ?? '', { page: 1, pageSize: 100 }, signal),
    enabled: userId !== null && requestId !== undefined && requestId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useInvitationsQuery(status: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: invitationsListQueryKey(userId, status),
    queryFn: ({ signal }) =>
      getInvitations({ ...(status === '' ? {} : { status }), page: 1, pageSize: 100 }, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useInvitationQuery(invitationId: string | undefined) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: invitationQueryKey(userId, invitationId),
    queryFn: ({ signal }) => getInvitation(invitationId ?? '', signal),
    enabled: userId !== null && invitationId !== undefined && invitationId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

function useInvalidateInvitations(
  userId: string | null,
  requestId?: string,
  invitationId?: string,
) {
  const queryClient = useQueryClient();
  return (): void => {
    void queryClient.invalidateQueries({ queryKey: ['invitations', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard', userId ?? 'anonymous'] });
    if (requestId !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: requestInvitationsQueryKey(userId, requestId),
      });
      void queryClient.invalidateQueries({ queryKey: requestQueryKey(userId, requestId) });
      void queryClient.invalidateQueries({
        queryKey: ['request-history', userId ?? 'anonymous', requestId],
      });
    }
    if (invitationId !== undefined) {
      void queryClient.invalidateQueries({ queryKey: invitationQueryKey(userId, invitationId) });
    }
  };
}

export function useCreateInvitations(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateInvitations(userId, requestId);
  return useMutation({
    mutationFn: (body: CreateInvitationsInput) => createInvitations(requestId, body),
    onSuccess: invalidate,
  });
}

export function useRespondInvitation(invitationId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateInvitations(userId, undefined, invitationId);
  return useMutation({
    mutationFn: (body: RespondInvitationInput) => respondInvitation(invitationId, body),
    onSuccess: invalidate,
  });
}

export function useDeclineInvitation(invitationId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateInvitations(userId, undefined, invitationId);
  return useMutation({
    mutationFn: (body: DeclineInvitationInput) => declineInvitation(invitationId, body),
    onSuccess: invalidate,
  });
}

export function useComparisonQuery(requestId: string | undefined) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: comparisonQueryKey(userId, requestId),
    queryFn: ({ signal }) => getComparison(requestId ?? '', signal),
    enabled: userId !== null && requestId !== undefined && requestId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useEstimateQuery(
  requestId: string | undefined,
  offerIds: readonly string[],
  enabled = true,
) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: estimateQueryKey(userId, requestId, offerIds),
    queryFn: () => estimateOffers(requestId ?? '', { offerIds: [...offerIds] }),
    enabled: enabled && userId !== null && requestId !== undefined && requestId !== '',
    retry: false,
    staleTime: 0,
  });
}

export function useRevisionsQuery(requestId: string | undefined) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: revisionsQueryKey(userId, requestId),
    queryFn: ({ signal }) => getRevisions(requestId ?? '', { page: 1, pageSize: 100 }, signal),
    enabled: userId !== null && requestId !== undefined && requestId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useRevisionQuery(requestId: string | undefined, revisionId: string | undefined) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: revisionQueryKey(userId, requestId, revisionId),
    queryFn: ({ signal }) => getRevision(requestId ?? '', revisionId ?? '', signal),
    enabled:
      userId !== null &&
      requestId !== undefined &&
      requestId !== '' &&
      revisionId !== undefined &&
      revisionId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useSubmitReview(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ReviewInput) => submitReview(requestId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: requestQueryKey(userId, requestId) });
      void queryClient.invalidateQueries({ queryKey: revisionsQueryKey(userId, requestId) });
      void queryClient.invalidateQueries({
        queryKey: ['request-history', userId ?? 'anonymous', requestId],
      });
      void queryClient.invalidateQueries({ queryKey: ['requests', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard', userId ?? 'anonymous'] });
    },
  });
}
