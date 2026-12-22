import { useQuery } from '@tanstack/react-query';
import { getMe } from './userApi';
import { userQueryKey, type User } from '../model/types';

export function useProfileQuery(user: User | null) {
  return useQuery({
    queryKey: userQueryKey(user?.id),
    queryFn: async ({ signal }) => (await getMe({ signal })).data,
    initialData: user ?? undefined,
    enabled: user !== null,
    staleTime: 15_000,
  });
}
