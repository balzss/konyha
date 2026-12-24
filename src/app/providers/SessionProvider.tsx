import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useIsRestoring, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Me, OwnerRef } from '@shared/types'

type SessionContextType = {
  /** The signed-in user, or null for a visitor */
  user: Me | null
  /** True when a user is signed in. Pages that belong to the user need it, and it is the gate for their own data. */
  signedIn: boolean
  isAdmin: boolean
  /** On a one-user site, the person whose page a visitor sees at / */
  soleUser: OwnerRef | null
  loading: boolean
}

type SessionResponse = { user: Me | null; soleUser: OwnerRef | null }

const SessionContext = createContext<SessionContextType | undefined>(undefined)

export function SessionProvider({ children }: { children: ReactNode }) {
  // The persisted cache restores asynchronously, and until it has, the query reports neither data nor loading
  const isRestoring = useIsRestoring()
  const { data, isLoading } = useQuery({
    queryKey: ['session'],
    queryFn: () => api<SessionResponse>('/api/session'),
    staleTime: 60_000,
    retry: false,
  })

  const value = useMemo(
    () => ({
      user: data?.user ?? null,
      signedIn: Boolean(data?.user),
      isAdmin: data?.user?.isAdmin ?? false,
      soleUser: data?.soleUser ?? null,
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
