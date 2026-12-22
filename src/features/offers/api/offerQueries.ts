import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import { requestQueryKey } from '@/features/requests/api/requestQueries';
import {
  createInvitations,
  declineInvitation,
  getInvitation,
  getInvitations,
  getRequestInvitations,
  respondInvitation,
  type CreateInvitationsInput,
  type DeclineInvitationInput,
  type RespondInvitationInput,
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
