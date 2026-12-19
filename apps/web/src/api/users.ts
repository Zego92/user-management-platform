import type {
  CreateUserDto,
  UpdateUserDto,
  UserResponseDto,
} from '@ump/contracts';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '@/api/client';
import { SESSION_KEY, USERS_KEY } from '@/api/keys';
import { unwrap } from '@/api/problem';

export const PAGE_SIZE = 6;

export function useUsersPage(page: number) {
  return useQuery({
    queryKey: [...USERS_KEY, page],
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/users', {
          params: { query: { page, pageSize: PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateUserDto) =>
      unwrap(await api.POST('/api/v1/users', { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: USERS_KEY }),
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      changes,
    }: {
      id: string;
      changes: UpdateUserDto;
    }): Promise<UserResponseDto> =>
      unwrap(
        await api.PATCH('/api/v1/users/{id}', {
          params: { path: { id } },
          body: changes,
        }),
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: USERS_KEY }),
        queryClient.invalidateQueries({ queryKey: SESSION_KEY }),
      ]),
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(
        await api.DELETE('/api/v1/users/{id}', { params: { path: { id } } }),
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: USERS_KEY }),
  });
}
