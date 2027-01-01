import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** A link the admin hands to someone. The secret is in `path`, and the server keeps only its hash. */
export type CreatedLink = { path: string; expiresAt: string }

/** A signup link, with the email it is tied to (null when the person picks their own). */
export type SignupLink = CreatedLink & { email: string | null }

/** Emails make one link each. Without any, `count` open links are made. */
export type SignupLinkRequest = { emails?: string[]; count?: number }

export function useCreateSignupLinks() {
  return useMutation({
    mutationFn: async (request: SignupLinkRequest) =>
      (
        await api<{ links: SignupLink[] }>('/api/admin/signup-links', {
          method: 'POST',
          json: request,
        })
      ).links,
  })
}

export function useCreateResetLink() {
  return useMutation({
    mutationFn: (userId: string) =>
      api<CreatedLink>(`/api/admin/users/${userId}/reset-link`, { method: 'POST', json: {} }),
  })
}
