import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { Features, UserConfig } from '@shared/types'

type ConfigUpdates = { name?: string; language?: string; features?: Partial<Features> }

export function useUpdateConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (updates: ConfigUpdates) =>
      api<UserConfig>('/api/config', { method: 'PATCH', json: updates }),
    onSuccess: (updatedConfig) => {
      queryClient.setQueryData(['userConfig'], updatedConfig)
      // The contribute entry points on the user's page read the switch from their public profile
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
