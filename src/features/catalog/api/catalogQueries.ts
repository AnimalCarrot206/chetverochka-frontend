import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import {
  createCategory,
  createProduct,
  createUnit,
  deleteProduct,
  getCategories,
  getProducts,
  getUnits,
  updateCategory,
  updateProduct,
  updateUnit,
  type CategoriesParams,
  type CreateCategoryRequest,
  type CreateProductRequest,
  type CreateUnitRequest,
  type ProductsParams,
  type UnitsParams,
  type UpdateCategoryRequest,
  type UpdateProductRequest,
  type UpdateUnitRequest,
} from './catalogApi';

export function categoriesQueryKey(userId: string | null, params: CategoriesParams) {
  return [
    'categories',
    userId ?? 'anonymous',
    params.active ?? 'all',
    params.q ?? '',
    params.page ?? 1,
    params.pageSize ?? 100,
  ] as const;
}

export function unitsQueryKey(userId: string | null, params: UnitsParams) {
  return [
    'units',
    userId ?? 'anonymous',
    params.active ?? 'all',
    params.q ?? '',
    params.page ?? 1,
    params.pageSize ?? 100,
  ] as const;
}

export function productsQueryKey(userId: string | null, params: ProductsParams) {
  return [
    'products',
    userId ?? 'anonymous',
    params.categoryId ?? '',
    params.q ?? '',
    params.page ?? 1,
    params.pageSize ?? 20,
  ] as const;
}

export function useCategoriesQuery(params: CategoriesParams = {}) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: categoriesQueryKey(userId, params),
    queryFn: ({ signal }) => getCategories(params, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useUnitsQuery(params: UnitsParams = {}) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: unitsQueryKey(userId, params),
    queryFn: ({ signal }) => getUnits(params, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useProductsQuery(params: ProductsParams = {}) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: productsQueryKey(userId, params),
    queryFn: ({ signal }) => getProducts(params, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

function useInvalidateCatalog() {
  const queryClient = useQueryClient();
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return (): void => {
    void queryClient.invalidateQueries({ queryKey: ['categories', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['units', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['products', userId ?? 'anonymous'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard', userId ?? 'anonymous'] });
  };
}

export function useCreateCategory() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: (body: CreateCategoryRequest) => createCategory(body),
    onSuccess: invalidate,
  });
}

export function useUpdateCategory() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCategoryRequest }) =>
      updateCategory(id, body),
    onSuccess: invalidate,
  });
}

export function useCreateUnit() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: (body: CreateUnitRequest) => createUnit(body),
    onSuccess: invalidate,
  });
}

export function useUpdateUnit() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateUnitRequest }) => updateUnit(id, body),
    onSuccess: invalidate,
  });
}

export function useCreateProduct() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: (body: CreateProductRequest) => createProduct(body),
    onSuccess: invalidate,
  });
}

export function useUpdateProduct() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateProductRequest }) =>
      updateProduct(id, body),
    onSuccess: invalidate,
  });
}

export function useDeleteProduct() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, version }: { id: string; version: number }) => deleteProduct(id, version),
    onSuccess: invalidate,
  });
}
