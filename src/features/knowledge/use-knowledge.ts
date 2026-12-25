import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/app/providers/SessionProvider'
import { useFeatures } from '@/hooks/use-features'
import type { KnowledgeEntry } from '@shared/types'

type EntryInput = { title: string; summary: string; keywords: string; body: string }

/**
 * Hook to fetch every entry, most recently edited first. They are only readable in edit mode, and
 * nothing is requested while the feature is off.
 */
export const useKnowledge = () => {
  const { signedIn } = useSession()
  const { knowledge } = useFeatures()
  const {
    data: entries,
    isPending,
    error,
  } = useQuery({
    queryKey: ['knowledge'],
    queryFn: () => api<KnowledgeEntry[]>('/api/knowledge'),
    enabled: signedIn && knowledge,
  })

  return { entries: entries || [], loading: isPending, error }
}

/** Hook for entry mutations. Each one writes its result to the cache instead of refetching. */
export const useKnowledgeMutations = () => {
  const queryClient = useQueryClient()
  const setEntries = (update: (entries: KnowledgeEntry[]) => KnowledgeEntry[]) =>
    queryClient.setQueryData<KnowledgeEntry[]>(['knowledge'], (entries) => update(entries ?? []))

  const createEntry = useMutation({
    mutationFn: (input: EntryInput) =>
      api<KnowledgeEntry>('/api/knowledge', { method: 'POST', json: input }),
    onSuccess: (entry) => setEntries((entries) => [entry, ...entries]),
  })

  // The edited entry moves to the top, where the list puts the most recently edited
  const updateEntry = useMutation({
    mutationFn: ({ id, ...input }: EntryInput & { id: string }) =>
      api<KnowledgeEntry>(`/api/knowledge/${id}`, { method: 'PUT', json: input }),
    onSuccess: (entry) =>
      setEntries((entries) => [entry, ...entries.filter((e) => e.id !== entry.id)]),
  })

  const deleteEntry = useMutation({
    mutationFn: (id: string) =>
      api<{ message: string }>(`/api/knowledge/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => setEntries((entries) => entries.filter((e) => e.id !== id)),
  })

  return { createEntry, updateEntry, deleteEntry }
}
