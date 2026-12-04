import { QueryClient } from '@tanstack/react-query';

export const apiQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 60_000,
      gcTime: 60 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
  },
});

/** Shared entry point for API requests outside React components. */
export function fetchApiQuery<T>(
  key: readonly unknown[],
  queryFn: () => Promise<T>,
  staleTime: number,
): Promise<T> {
  return apiQueryClient.fetchQuery({
    queryKey: ['api', ...key],
    queryFn,
    staleTime,
    gcTime: Math.max(staleTime * 6, 60_000),
  });
}

/** Clear cached API data after an explicit user refresh. */
export function invalidateApiCache(): void {
  apiQueryClient.clear();
}
