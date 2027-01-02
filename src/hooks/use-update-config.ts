import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { BottomNavKey, Features, UserConfig } from '@shared/types'

type ConfigUpdates = {
  name?: string
  language?: string
  features?: Partial<Features>
  bottomNav?: BottomNavKey[]
}

export function useUpdateConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (updates: ConfigUpdates) =>
      api<UserConfig>('/api/config', { method: 'PATCH', json: updates }),
    // A switch or a bottom bar pick should move the moment it's touched, so the cached config takes the change first
    // and goes back to what it was if the server refuses it.
    onMutate: async (updates) => {
      if (!updates.features && !updates.bottomNav) return { previous: undefined }
      await queryClient.cancelQueries({ queryKey: ['userConfig'] })
      const previous = queryClient.getQueryData<UserConfig>(['userConfig'])
      if (previous) {
        queryClient.setQueryData<UserConfig>(['userConfig'], {
          ...previous,
          features: { ...previous.features, ...updates.features },
          bottomNav: updates.bottomNav ?? previous.bottomNav,
        })
      }
      return { previous }
    },
    onError: (_error, _updates, context) => {
      if (context?.previous) queryClient.setQueryData(['userConfig'], context.previous)
      // Whatever the server still holds is the truth, so fetch it when the connection allows
      queryClient.invalidateQueries({ queryKey: ['userConfig'] })
    },
    onSuccess: (updatedConfig) => {
      queryClient.setQueryData(['userConfig'], updatedConfig)
      // The contribute entry points on the user's page read the switch from their public profile
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
