'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiError } from '@/services/api-client';

/**
 * Small data-fetching hook: GETs a path from the API and exposes
 * loading/error/data state. Replace with TanStack Query later if needed.
 */
export function useApi<T>(path: string, enabled = true) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(enabled);

  const refetch = useCallback(() => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    apiFetch<T>(path)
      .then(setData)
      .catch((err: unknown) => {
        setError(
          err instanceof ApiError
            ? err
            : new ApiError(err instanceof Error ? err.message : 'Unknown error', 0),
        );
      })
      .finally(() => setLoading(false));
  }, [path, enabled]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, error, loading, refetch };
}
