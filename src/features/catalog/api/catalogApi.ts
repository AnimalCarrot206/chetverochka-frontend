import { apiRequest } from '@/shared/api/client';
import type { components } from '@/shared/api/generated';

export type CategoryItem = components['schemas']['CategoryDto'];
export type CategoryListResponse = components['schemas']['CategoryListResponseDto'];
export type CategoryResponse = components['schemas']['CategoryResponseDto'];
export type CreateCategoryRequest = components['schemas']['CreateCategoryDto'];
export type UpdateCategoryRequest = components['schemas']['UpdateCategoryDto'];
export type UnitItem = components['schemas']['UnitDto'];
export type UnitListResponse = components['schemas']['UnitListResponseDto'];
export type UnitResponse = components['schemas']['UnitResponseDto'];
export type CreateUnitRequest = components['schemas']['CreateUnitDto'];
export type UpdateUnitRequest = components['schemas']['UpdateUnitDto'];
export type ProductItem = components['schemas']['ProductDto'];
export type ProductListResponse = components['schemas']['ProductListResponseDto'];
export type ProductResponse = components['schemas']['ProductResponseDto'];
export type CreateProductRequest = components['schemas']['CreateProductDto'];
export type UpdateProductRequest = components['schemas']['UpdateProductDto'];

export interface CategoriesParams {
  active?: boolean;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface UnitsParams {
  active?: boolean;
  q?: string;
  page?: number;
  pageSize?: number;
}

export interface ProductsParams {
  categoryId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}

export function getCategories(
  params: CategoriesParams,
  signal?: AbortSignal,
): Promise<CategoryListResponse> {
  return apiRequest<CategoryListResponse>('/api/categories', {
    method: 'GET',
    signal,
    query: {
      active: params.active,
      q: params.q,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function createCategory(body: CreateCategoryRequest): Promise<CategoryResponse> {
  return apiRequest<CategoryResponse>('/api/categories', { method: 'POST', body });
}

export function updateCategory(id: string, body: UpdateCategoryRequest): Promise<CategoryResponse> {
  return apiRequest<CategoryResponse>('/api/categories/{id}', {
    method: 'PATCH',
    pathParams: { id },
    body,
  });
}

export function getUnits(params: UnitsParams, signal?: AbortSignal): Promise<UnitListResponse> {
  return apiRequest<UnitListResponse>('/api/units', {
    method: 'GET',
    signal,
    query: {
      active: params.active,
      q: params.q,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function createUnit(body: CreateUnitRequest): Promise<UnitResponse> {
  return apiRequest<UnitResponse>('/api/units', { method: 'POST', body });
}

export function updateUnit(id: string, body: UpdateUnitRequest): Promise<UnitResponse> {
  return apiRequest<UnitResponse>('/api/units/{id}', {
    method: 'PATCH',
    pathParams: { id },
    body,
  });
}

export function getProducts(
  params: ProductsParams,
  signal?: AbortSignal,
): Promise<ProductListResponse> {
  return apiRequest<ProductListResponse>('/api/products', {
    method: 'GET',
    signal,
    query: {
      categoryId: params.categoryId,
      q: params.q,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function getProduct(id: string, signal?: AbortSignal): Promise<ProductResponse> {
  return apiRequest<ProductResponse>('/api/products/{id}', {
    method: 'GET',
    pathParams: { id },
    signal,
  });
}

export function createProduct(body: CreateProductRequest): Promise<ProductResponse> {
  return apiRequest<ProductResponse>('/api/products', { method: 'POST', body });
}

export function updateProduct(id: string, body: UpdateProductRequest): Promise<ProductResponse> {
  return apiRequest<ProductResponse>('/api/products/{id}', {
    method: 'PATCH',
    pathParams: { id },
    body,
  });
}

export function deleteProduct(id: string, version: number): Promise<undefined> {
  return apiRequest<undefined>('/api/products/{id}', {
    method: 'DELETE',
    pathParams: { id },
    query: { version },
  });
}
