import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Entity, Resource } from "../services/resource";

export type ResourceState<T extends Entity> = {
  items: T[];
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  create: (input: T) => Promise<T>;
  update: (id: string, patch: Partial<T>) => Promise<T>;
  remove: (id: string) => Promise<void>;
  isSaving: boolean;
};

export type ResourceQueryOptions = {
  refetchOnMount?: boolean | "always";
};

/**
 * Generic React Query wrapper for a {@link Resource}. Reads come from a query
 * (with a loading + error state) and every write is applied optimistically with
 * an automatic rollback if the request fails.
 */
export function useResource<T extends Entity>(
  resource: Resource<T>,
  fallback: T[],
  queryOptions: ResourceQueryOptions = {}
): ResourceState<T> {
  const queryClient = useQueryClient();
  const queryKey = [resource.key] as const;

  const query = useQuery({
    queryKey,
    queryFn: () => resource.list(),
    staleTime: 30_000,
    ...queryOptions
  });

  const create = useMutation({
    mutationFn: (input: T) => resource.create(input),
    onMutate: async (input: T) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<T[]>(queryKey) ?? fallback;
      queryClient.setQueryData<T[]>(queryKey, [input, ...previous]);
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey })
  });

  const update = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<T> }) => resource.update(id, patch),
    onMutate: async ({ id, patch }: { id: string; patch: Partial<T> }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<T[]>(queryKey) ?? fallback;
      queryClient.setQueryData<T[]>(queryKey, previous.map(item => (item.id === id ? { ...item, ...patch } : item)));
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey })
  });

  const remove = useMutation({
    mutationFn: (id: string) => resource.remove(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<T[]>(queryKey) ?? fallback;
      queryClient.setQueryData<T[]>(queryKey, previous.filter(item => item.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey })
  });

  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    refetch: () => void query.refetch(),
    create: create.mutateAsync,
    update: (id: string, patch: Partial<T>) => update.mutateAsync({ id, patch }),
    remove: remove.mutateAsync,
    isSaving: create.isPending || update.isPending || remove.isPending
  };
}
