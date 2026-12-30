import { Suspense, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'
import { MotionConfig } from 'motion/react'
import { SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { ApiError } from '@/lib/api'
import { ConfirmDialogProvider } from './ConfirmDialogProvider'
import { NavigationGuardProvider } from './NavigationGuardProvider'
import { ThemeProvider } from './ThemeProvider'
import { I18nProvider } from './I18nProvider'
import { CACHE_KEY } from './persisted-cache'
import { ClientModeGate } from './ClientModeGate'
import { SessionProvider } from './SessionProvider'

const CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 7

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Serve cached data offline instead of pausing the query
      networkMode: 'offlineFirst',
      gcTime: CACHE_MAX_AGE,
      // Navigating between pages reuses the cache instead of refetching on every mount
      staleTime: 1000 * 30,
      // Retrying a 4xx response cannot succeed
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status < 500) && failureCount < 2,
    },
  },
})

const persister = createAsyncStoragePersister({
  storage: {
    getItem: (key) => get<string>(key),
    setItem: (key, value) => set(key, value),
    removeItem: (key) => del(key),
  },
  key: CACHE_KEY,
  // Each save serializes the whole cache, so batch the bursts that page changes and refetches cause
  throttleTime: 5_000,
})

// In the client build the data already lives in IndexedDB, so a second saved copy could only
// serve a list from before the last change.
function QueryProvider({ children }: { children: ReactNode }) {
  if (import.meta.env.VITE_MODE === 'client') {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
  return (
    <PersistQueryClientProvider
      client={queryClient}
      // A new deploy discards the old cache, in case the data shape changed
      persistOptions={{ persister, maxAge: CACHE_MAX_AGE, buster: __BUILD_SHA__ }}
    >
      {children}
    </PersistQueryClientProvider>
  )
}

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <ThemeProvider>
        <QueryProvider>
          <I18nProvider>
            <ClientModeGate>
              <SessionProvider>
                <ConfirmDialogProvider>
                  <NavigationGuardProvider>
                    <MotionConfig reducedMotion="user">
                      <SidebarProvider>{children}</SidebarProvider>
                    </MotionConfig>
                    <Toaster
                      toastOptions={{ style: { padding: '0.5rem 1rem' } }}
                      // Keep toasts above the bottom nav (4rem, 1px border, safe area) on phones.
                      mobileOffset={{ bottom: 'calc(5rem + 1px + env(safe-area-inset-bottom))' }}
                    />
                  </NavigationGuardProvider>
                </ConfirmDialogProvider>
              </SessionProvider>
            </ClientModeGate>
          </I18nProvider>
        </QueryProvider>
      </ThemeProvider>
    </Suspense>
  )
}
