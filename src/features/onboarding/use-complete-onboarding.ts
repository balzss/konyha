import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Me } from '@shared/types'

/** Marks the first-run setup as done, whether the user finished it or skipped it. */
export function useCompleteOnboarding() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => api<Me>('/api/me/onboarded', { method: 'POST' }),
    onSuccess: (me) => {
      queryClient.setQueryData(['session'], (session: object | undefined) => ({
        ...session,
        user: me,
      }))
    },
  })
}
