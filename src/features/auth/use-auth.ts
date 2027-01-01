import { useMutation, useQueryClient } from '@tanstack/react-query'
import { clearPersistedCache } from '@/app/providers/persisted-cache'
import { api } from '@/lib/api'
import type { Me } from '@shared/types'

/** Waits for the session to reload, so the page that follows sees who is signed in. */
function useRefreshSession() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['session'] })
}

export function useLogin() {
  const refreshSession = useRefreshSession()
  return useMutation({
    mutationFn: (credentials: { email: string; password: string }) =>
      api<Me>('/api/auth/login', { method: 'POST', json: credentials }),
    onSuccess: refreshSession,
  })
}

export function useSignup(token: string) {
  const refreshSession = useRefreshSession()
  return useMutation({
    mutationFn: (account: { email: string; password: string; language: string }) =>
      api<Me>('/api/auth/signup', { method: 'POST', json: { token, ...account } }),
    onSuccess: refreshSession,
  })
}

export function useResetPassword(token: string) {
  const refreshSession = useRefreshSession()
  return useMutation({
    mutationFn: (password: string) =>
      api<Me>('/api/auth/reset', { method: 'POST', json: { token, password } }),
    onSuccess: refreshSession,
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (passwords: { current: string; password: string }) =>
      api<{ ok: true }>('/api/auth/password', { method: 'POST', json: passwords }),
  })
}

/** Ends the session on the server, drops what this device cached for the user, and starts over. */
export function useSignOut() {
  return useMutation({
    mutationFn: () => api<{ ok: true }>('/api/auth/logout', { method: 'POST', json: {} }),
    onSuccess: async () => {
      await clearPersistedCache()
      window.location.assign('/')
    },
  })
}
