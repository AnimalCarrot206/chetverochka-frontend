import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import {
  addItem,
  archiveRequest,
  cancelRequest,
  claimRequest,
  createComment,
  createRequest,
  deleteItem,
  getComments,
  getFreeRequests,
  getHistory,
  getRequest,
  getRequests,
  importItems,
  submitRequest,
  type CreateItemInput,
  type CreateRequestInput,
  type FreeRequestsParams,
  type ImportItemsInput,
  type RequestsParams,
} from './requestApi';

export function requestsQueryKey(userId: string | null, params: RequestsParams) {
  return [
    'requests',
    userId ?? 'anonymous',
    params.eventId ?? '',
    params.status ?? '',
    params.purchaserId ?? '',
    params.from ?? '',
    params.to ?? '',
    params.q ?? '',
    params.page ?? 1,
    params.pageSize ?? 20,
  ] as const;
}

export function freeRequestsQueryKey(userId: string | null, params: FreeRequestsParams) {
  return [
    'free-requests',
    userId ?? 'anonymous',
    params.q ?? '',
    params.from ?? '',
    params.to ?? '',
    params.page ?? 1,
    params.pageSize ?? 20,
  ] as const;
}

export function requestQueryKey(userId: string | null, requestId: string | undefined) {
  return ['request', userId ?? 'anonymous', requestId ?? 'none'] as const;
}

export function requestCommentsQueryKey(
  userId: string | null,
  requestId: string | undefined,
  page: number,
  pageSize: number,
) {
  return ['request-comments', userId ?? 'anonymous', requestId ?? 'none', page, pageSize] as const;
}

export function requestHistoryQueryKey(
  userId: string | null,
  requestId: string | undefined,
  page: number,
  pageSize: number,
) {
  return ['request-history', userId ?? 'anonymous', requestId ?? 'none', page, pageSize] as const;
}

export function useRequestsQuery(params: RequestsParams) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: requestsQueryKey(userId, params),
    queryFn: ({ signal }) => getRequests(params, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useFreeRequestsQuery(params: FreeRequestsParams) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: freeRequestsQueryKey(userId, params),
    queryFn: ({ signal }) => getFreeRequests(params, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useRequestQuery(requestId: string | undefined) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: requestQueryKey(userId, requestId),
    queryFn: ({ signal }) => getRequest(requestId ?? '', signal),
    enabled: userId !== null && requestId !== undefined && requestId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useRequestCommentsQuery(requestId: string | undefined, page: number) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: requestCommentsQueryKey(userId, requestId, page, 20),
    queryFn: ({ signal }) => getComments(requestId ?? '', { page, pageSize: 20 }, signal),
    enabled: userId !== null && requestId !== undefined && requestId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useRequestHistoryQuery(requestId: string | undefined, page: number) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: requestHistoryQueryKey(userId, requestId, page, 20),
    queryFn: ({ signal }) => getHistory(requestId ?? '', { page, pageSize: 20 }, signal),
    enabled: userId !== null && requestId !== undefined && requestId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

function useInvalidateRequests(userId: string | null, requestId?: string) {
  const queryClient = useQueryClient();
  return (): void => {
    void queryClient.invalidateQueries({ queryKey: ['requests', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['free-requests', userId ?? 'anonymous'] });
    if (requestId !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: requestQueryKey(userId, requestId),
      });
      void queryClient.invalidateQueries({
        queryKey: ['request-comments', userId ?? 'anonymous', requestId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['request-history', userId ?? 'anonymous', requestId],
      });
    }
    void queryClient.invalidateQueries({ queryKey: ['dashboard', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['notifications', userId ?? 'anonymous'] });
  };
}

export function useCreateRequest() {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateRequests(userId);
  return useMutation({
    mutationFn: (body: CreateRequestInput) => createRequest(body),
    onSuccess: invalidate,
  });
}

export function useAddItem(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateRequests(userId, requestId);
  return useMutation({
    mutationFn: (body: CreateItemInput) => addItem(requestId, body),
    onSuccess: invalidate,
  });
}

export function useDeleteItem(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateRequests(userId, requestId);
  return useMutation({
    mutationFn: ({ itemId, version }: { itemId: string; version: number }) =>
      deleteItem(requestId, itemId, version),
    onSuccess: invalidate,
  });
}

export function useImportItems(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateRequests(userId, requestId);
  return useMutation({
    mutationFn: (input: ImportItemsInput) => importItems(requestId, input),
    onSuccess: invalidate,
  });
}

export type RequestCommand =
  | { type: 'submit'; version: number }
  | { type: 'cancel'; version: number; reason: string }
  | { type: 'archive'; version: number };

export function useRequestCommand(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateRequests(userId, requestId);
  return useMutation({
    mutationFn: (command: RequestCommand) => {
      switch (command.type) {
        case 'submit':
          return submitRequest(requestId, command.version);
        case 'cancel':
          return cancelRequest(requestId, command.version, command.reason);
        case 'archive':
          return archiveRequest(requestId, command.version);
      }
    },
    onSuccess: invalidate,
  });
}

export function useClaimRequest() {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateRequests(userId);
  return useMutation({
    mutationFn: ({ requestId, version }: { requestId: string; version: number }) =>
      claimRequest(requestId, version),
    onSuccess: invalidate,
  });
}

export function useCreateComment(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateRequests(userId, requestId);
  return useMutation({
    mutationFn: (text: string) => createComment(requestId, text),
    onSuccess: invalidate,
  });
}
