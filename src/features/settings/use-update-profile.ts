import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Me } from '@shared/types'

type ProfileUpdates = {
  handle?: string
  displayName?: string | null
  language?: 'en' | 'hu'
  acceptsContributions?: boolean
}

export function useUpdateProfile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (updates: ProfileUpdates) => api<Me>('/api/me', { method: 'PATCH', json: updates }),
    onSuccess: (me) => {
      queryClient.setQueryData(['session'], (session: object | undefined) => ({
        ...session,
        user: me,
      }))
      // The language and the handle show up in config, lists, tags and the owner's page
      queryClient.invalidateQueries({ queryKey: ['userConfig'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      queryClient.invalidateQueries({ queryKey: ['tags'] })
    },
  })
}
