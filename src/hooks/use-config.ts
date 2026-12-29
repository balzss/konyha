import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ConfigResponse } from '@shared/types'

export function useConfig() {
  return useQuery({
    queryKey: ['userConfig'],
    queryFn: () => api<ConfigResponse>('/api/config'),
  })
}
