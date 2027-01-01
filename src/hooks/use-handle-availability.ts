import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'
import { isValidHandle } from '@shared/handle'

export type HandleStatus = 'unchanged' | 'invalid' | 'checking' | 'available' | 'taken'

const DEBOUNCE_MS = 400

/**
 * Whether `handle` can be taken. The server has no availability call, so this looks the handle up:
 * a user page means taken, a 404 means free. The PATCH still decides, since someone can take it
 * in between.
 */
export function useHandleAvailability(handle: string, current: string): HandleStatus {
  const [settled, setSettled] = useState(handle)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(handle), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [handle])

  const checkable = isValidHandle(handle) && handle !== current
  const { data: taken, isPending } = useQuery({
    queryKey: ['handle-taken', settled],
    queryFn: () =>
      api(`/api/users/${settled}`).then(
        () => true,
        (error) => {
          if (error instanceof ApiError && error.status === 404) return false
          throw error
        }
      ),
    enabled: checkable && settled === handle,
    staleTime: 0,
    gcTime: 0,
  })

  if (handle === current) return 'unchanged'
  if (!isValidHandle(handle)) return 'invalid'
  if (settled !== handle || isPending) return 'checking'
  return taken ? 'taken' : 'available'
}
