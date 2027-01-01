import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import { useIsRestoring, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { AuthMode } from '@shared/auth'
import type { Me, OwnerRef } from '@shared/types'
import { clearPersistedCache } from './persisted-cache'

type SessionContextType = {
  /** The signed-in user, or null for a visitor */
  user: Me | null
  /** True when a user is signed in. Pages that belong to the user need it, and it is the gate for their own data. */
  signedIn: boolean
  isAdmin: boolean
  /** On a one-user site, the person whose page a visitor sees at / */
  soleUser: OwnerRef | null
  /** How people sign in here. It decides which sign-in, sign-out and password controls show. */
  authMode: AuthMode
  loading: boolean
}

type SessionResponse = { user: Me | null; soleUser: OwnerRef | null; authMode: AuthMode }

/** The id of the user the cached data on this device belongs to. Empty for a visitor. */
const CACHE_OWNER_KEY = 'konyha-cache-owner'

/** Shared so providers outside `SessionProvider` can read the session without fetching it. */
export const sessionQuery = {
  queryKey: ['session'],
  queryFn: () => api<SessionResponse>('/api/session'),
} as const

const SessionContext = createContext<SessionContextType | undefined>(undefined)

export function SessionProvider({ children }: { children: ReactNode }) {
  // The persisted cache restores asynchronously, and until it has, the query reports neither data nor loading
  const isRestoring = useIsRestoring()
  const queryClient = useQueryClient()
  const { data, isLoading, isFetching, isFetchedAfterMount, isError } = useQuery({
    ...sessionQuery,
    staleTime: 60_000,
    retry: false,
  })

  // Everything cached here belongs to one user. When the server says someone else is signed in,
  // or no one is (an expired cookie, a sign-out), drop it. A session that is only restored from
  // the cache, or that couldn't be fetched, proves nothing, so it waits.
  const settled = isFetchedAfterMount && !isFetching && !isError && data !== undefined
  const userId = data?.user?.id ?? ''
  useEffect(() => {
    if (!settled) return
    try {
      const previous = localStorage.getItem(CACHE_OWNER_KEY)
      if (previous !== null && previous !== userId) {
        void clearPersistedCache()
        void queryClient.resetQueries({ predicate: (query) => query.queryKey[0] !== 'session' })
      }
      localStorage.setItem(CACHE_OWNER_KEY, userId)
    } catch {
      // Storage can be blocked. Sign-out still clears the cache on its own.
    }
  }, [settled, userId, queryClient])

  const value = useMemo(
    () => ({
      user: data?.user ?? null,
      signedIn: Boolean(data?.user),
      isAdmin: data?.user?.isAdmin ?? false,
      soleUser: data?.soleUser ?? null,
      authMode: data?.authMode ?? 'cloudflare-access',
      loading: isLoading || isRestoring,
    }),
    [data, isLoading, isRestoring]
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession must be used within a SessionProvider')
  return context
}
