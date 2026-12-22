import { apiDownload, apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type DocumentItem = components['schemas']['DocumentDto'];
export type DocumentKind = DocumentItem['kind'];
export type DocumentListResponse = components['schemas']['DocumentListResponseDto'];
export type DocumentResponse = components['schemas']['DocumentResponseDto'];
export interface DocumentsParams {
  orderId?: string;
  kind?: string;
}

export function getDocuments(
  rid: string,
  params: DocumentsParams,
  signal?: AbortSignal,
): Promise<DocumentListResponse> {
  return apiRequest<DocumentListResponse>('/api/requests/{rid}/documents', {
    method: 'GET',
    pathParams: { rid },
    signal,
    query: {
      orderId: params.orderId,
      kind: params.kind,
    },
  });
}

export interface UploadDocumentInput {
  file: File;
  kind: DocumentKind;
  orderId?: string;
}

export function uploadDocument(rid: string, input: UploadDocumentInput): Promise<DocumentResponse> {
  const formData = new FormData();
  formData.append('kind', input.kind);
  if (input.orderId !== undefined && input.orderId !== '') {
    formData.append('orderId', input.orderId);
  }
  formData.append('file', input.file);
  return apiRequest<DocumentResponse>('/api/requests/{rid}/documents', {
    method: 'POST',
    pathParams: { rid },
    body: formData,
  });
}

export function downloadDocument(id: string) {
  return apiDownload('/api/documents/{id}/download', {
    method: 'GET',
    pathParams: { id },
  });
}

export function deleteDocument(id: string): Promise<undefined> {
  return apiRequest<undefined>('/api/documents/{id}', {
    method: 'DELETE',
    pathParams: { id },
  });
}
