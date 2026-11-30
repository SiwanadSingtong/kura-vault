import { useMemo } from 'react';
import useSWR from 'swr';
import { useVault } from '../context/VaultContext';
import { useDebounce } from './useDebounce';
import {
  type SearchRequestBody,
  type SearchResponseBody,
  type SearchScope,
  searchVaultBackend,
} from './vaultSearchApi';

interface UseVaultSearchOptions {
  scope: SearchScope;
  query: string;
  category?: string;
  page?: number;
  limit?: number;
  debounceMs?: number;
}

export function useVaultSearch<T>({
  scope,
  query,
  category = 'all',
  page = 1,
  limit = 100,
  debounceMs = 300,
}: UseVaultSearchOptions) {
  const { authUser, isEncrypted, data } = useVault();
  const { debouncedValue: debouncedQuery, isDebouncing } = useDebounce(query, debounceMs);

  const requestBody = useMemo<SearchRequestBody>(
    () => ({
      scope,
      query: debouncedQuery.trim(),
      filters: { category },
      pagination: { page, limit },
      sort: { field: 'updatedAt', direction: 'desc' },
    }),
    [scope, debouncedQuery, category, page, limit]
  );

  // Key includes user id, scope, debounced query, category, and local data length/sync version
  const dataVersion = data[scope].length;
  const swrKey = [
    'kura-vault-search',
    authUser?.id || 'local',
    scope,
    requestBody.query,
    category,
    page,
    limit,
    dataVersion,
    isEncrypted ? 'enc' : 'plain',
  ] as const;

  const { data: response, isLoading, isValidating, error } = useSWR<SearchResponseBody<T>>(
    swrKey,
    () =>
      searchVaultBackend<T>(requestBody, {
        useSupabaseRpc: Boolean(authUser),
        isEncrypted,
        localFallbackData: data,
      }),
    {
      keepPreviousData: true,
      revalidateOnFocus: false,
      dedupingInterval: 2000,
    }
  );

  return {
    items: response?.data || [],
    total: response?.meta.total ?? 0,
    source: response?.meta.source ?? 'local_fallback',
    isLoading: isDebouncing || isLoading || isValidating,
    isDebouncing,
    debouncedQuery: requestBody.query,
    error,
  };
}
