import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/model/auth-context';
import {
  getSupplierMe,
  getSuppliers,
  updateSupplierMe,
  type SuppliersParams,
  type UpdateSupplierMeRequest,
} from './supplierApi';

export function suppliersQueryKey(userId: string | null, params: SuppliersParams) {
  return [
    'suppliers',
    userId ?? 'anonymous',
    params.q ?? '',
    params.page ?? 1,
    params.pageSize ?? 20,
  ] as const;
}

export function supplierMeQueryKey(userId: string | null) {
  return ['supplier-me', userId ?? 'anonymous'] as const;
}

export function useSuppliersQuery(params: SuppliersParams) {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: suppliersQueryKey(userId, params),
    queryFn: ({ signal }) => getSuppliers(params, signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useSupplierMeQuery() {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useQuery({
    queryKey: supplierMeQueryKey(userId),
    queryFn: ({ signal }) => getSupplierMe(signal),
    enabled: userId !== null,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });
}

export function useUpdateSupplierMe() {
  const queryClient = useQueryClient();
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  return useMutation({
    mutationFn: (body: UpdateSupplierMeRequest) => updateSupplierMe(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: supplierMeQueryKey(userId) });
      void queryClient.invalidateQueries({ queryKey: ['suppliers', userId ?? 'anonymous'] });
      void queryClient.invalidateQueries({ queryKey: ['user', userId ?? 'anonymous'] });
    },
  });
}
