import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import {
  deleteDocument,
  getDocuments,
  uploadDocument,
  type DocumentsParams,
  type UploadDocumentInput,
} from './documentApi';

export function documentsQueryKey(
  userId: string | null,
  requestId: string | undefined,
  params: DocumentsParams,
) {
  return [
    'documents',
    userId ?? 'anonymous',
    requestId ?? 'none',
    params.orderId ?? '',
    params.kind ?? '',
  ] as const;
}

export function useDocumentsQuery(
  requestId: string | undefined,
  params: DocumentsParams,
  enabled = true,
) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: documentsQueryKey(userId, requestId, params),
    queryFn: ({ signal }) => getDocuments(requestId ?? '', params, signal),
    enabled:
      enabled &&
      userId !== null &&
      requestId !== undefined &&
      requestId !== '' &&
      params.orderId !== '',
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

function useInvalidateDocuments(userId: string | null, requestId: string) {
  const queryClient = useQueryClient();
  return (): void => {
    void queryClient.invalidateQueries({
      queryKey: ['documents', userId ?? 'anonymous', requestId],
    });
  };
}

export function useUploadDocument(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateDocuments(userId, requestId);
  return useMutation({
    mutationFn: (input: UploadDocumentInput) => uploadDocument(requestId, input),
    onSuccess: invalidate,
  });
}

export function useDeleteDocument(requestId: string) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const invalidate = useInvalidateDocuments(userId, requestId);
  return useMutation({
    mutationFn: (documentId: string) => deleteDocument(documentId),
    onSuccess: invalidate,
  });
}
