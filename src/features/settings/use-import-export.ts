import { useTranslations } from 'use-intl'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { DatabaseSchema } from '@shared/types'
import { myToast } from '@/components/feedback/toast'
import { markExported } from '@/lib/last-export'

type UseImportExportOptions = {
  onConfigImported?: (config: DatabaseSchema['userConfig']) => void
}

export function useImportExport(options: UseImportExportOptions = {}) {
  const t = useTranslations('SettingsPage')
  const queryClient = useQueryClient()

  const handleExport = async () => {
    try {
      const data = await api<DatabaseSchema>('/api/export')

      const json = JSON.stringify(data, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url

      const dateString = new Date().toISOString().slice(0, 10) // "YYYY-MM-DD"
      a.download = `konyha-library-${dateString}.json`

      a.click()
      URL.revokeObjectURL(url)
      markExported()
    } catch (error) {
      console.error('Failed to export data:', error)
      myToast({
        message: t('exportFailed'),
      })
    }
  }

  const importMutation = useMutation({
    mutationFn: (data: DatabaseSchema) => api('/api/import', { method: 'POST', json: data }),
    onSuccess: (_resp, variables) => {
      myToast({ message: t('importComplete') })
      // Optimistically apply imported config before refetch.
      if (variables?.userConfig && options.onConfigImported) {
        options.onConfigImported(variables.userConfig)
      }
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      queryClient.invalidateQueries({ queryKey: ['tags'] })
      queryClient.invalidateQueries({ queryKey: ['userConfig'] })
      queryClient.invalidateQueries({ queryKey: ['shoppingList'] })
      queryClient.invalidateQueries({ queryKey: ['ideas'] })
      queryClient.invalidateQueries({ queryKey: ['knowledge'] })
    },
    onError: (error: unknown) => {
      const msg = error instanceof Error ? error.message : t('unknownError')
      myToast({ message: t('importFailed', { message: msg }) })
    },
  })

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = async (e) => {
        try {
          const text = e.target?.result
          if (typeof text === 'string') {
            const data = JSON.parse(text)
            importMutation.mutate(data)
          }
        } catch (error) {
          console.error('Failed to parse JSON:', error)
          myToast({ message: t('invalidFile') })
        }
      }
      reader.readAsText(file)
    }
  }

  return { handleExport, handleImport, importing: importMutation.isPending }
}
