import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** A link the admin hands to someone. The secret is in `path`, and the server keeps only its hash. */
export type CreatedLink = { path: string; expiresAt: string }

/** A signup link, with the email it is tied to (null when the person picks their own). */
export type SignupLink = CreatedLink & { email: string | null }

export function useCreateSignupLink() {
  return useMutation({
    mutationFn: (email: string) =>
      api<SignupLink>('/api/admin/signup-links', {
        method: 'POST',
        json: email ? { email } : {},
      }),
  })
}

export function useCreateResetLink() {
  return useMutation({
    mutationFn: (userId: string) =>
      api<CreatedLink>(`/api/admin/users/${userId}/reset-link`, { method: 'POST', json: {} }),
  })
}
