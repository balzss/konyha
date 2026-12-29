import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { api, ApiError } from '@/lib/api'
import { forgetOwner } from '@/lib/remembered-owner'
import type { OwnerRef } from '@shared/types'

/**
 * The public profile of the user whose page is open. Null while loading or when there is no such
 * user, and `loading` tells the two apart.
 */
export function useOwnerProfile(handle: string | null) {
  const { data, error, isPending } = useQuery({
    queryKey: ['users', handle],
    queryFn: () => api<OwnerRef>(`/api/users/${handle}`),
    enabled: handle !== null,
  })
  // A removed or renamed user must not stay the remembered owner, or "Recipes" would lead nowhere
  useEffect(() => {
    if (handle && error instanceof ApiError && error.status === 404) forgetOwner(handle)
  }, [handle, error])
  return { profile: data ?? null, loading: handle !== null && isPending }
}
