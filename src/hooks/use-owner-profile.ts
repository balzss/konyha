import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { OwnerRef } from '@shared/types'

/** The public profile of the user whose page is open. Null while loading or when there is no such user. */
export function useOwnerProfile(handle: string | null) {
  const { data } = useQuery({
    queryKey: ['users', handle],
    queryFn: () => api<OwnerRef>(`/api/users/${handle}`),
    enabled: handle !== null,
    staleTime: 5 * 60_000,
  })
  return { profile: data ?? null }
}
