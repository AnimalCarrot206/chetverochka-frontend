import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type SupplierOption = components['schemas']['SupplierOptionDto'];
export type SupplierListResponse = components['schemas']['SupplierListResponseDto'];
export type SupplierItem = components['schemas']['SupplierDto'];
export type SupplierResponse = components['schemas']['SupplierResponseDto'];
export type UpdateSupplierMeRequest = components['schemas']['UpdateSupplierMeDto'];

export interface SuppliersParams {
  q?: string;
  page?: number;
  pageSize?: number;
}

export function getSuppliers(
  params: SuppliersParams,
  signal?: AbortSignal,
): Promise<SupplierListResponse> {
  return apiRequest<SupplierListResponse>('/api/suppliers', {
    method: 'GET',
    signal,
    query: {
      q: params.q,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function getSupplierMe(signal?: AbortSignal): Promise<SupplierResponse> {
  return apiRequest<SupplierResponse>('/api/suppliers/me', {
    method: 'GET',
    signal,
  });
}

export function updateSupplierMe(body: UpdateSupplierMeRequest): Promise<SupplierResponse> {
  return apiRequest<SupplierResponse>('/api/suppliers/me', {
    method: 'PATCH',
    body,
  });
}
