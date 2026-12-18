import { useQuery } from "@tanstack/react-query";

import { api } from "./api";

export function useApi<T = any>(path: string | null, opts: { refetchInterval?: number } = {}) {
  return useQuery<T>({
    queryKey: [path],
    queryFn: () => api<T>(path!),
    enabled: !!path,
    refetchInterval: opts.refetchInterval,
    retry: 1,
  });
}
