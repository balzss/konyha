import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/app/providers/SessionProvider'
import { api } from '@/lib/api'
import type { Contribution, ContributionDraft, RecipeStatus } from '@shared/types'

type Submission = ContributionDraft & {
  guestName: string
  /** The honeypot. People never see the field, so it stays empty. */
  website: string
  captchaToken?: string
}

/** Sends a guest's recipe to the inbox of the user with this handle. */
export function useSubmitContribution(handle: string) {
  return useMutation({
    mutationFn: (submission: Submission) =>
      api<{ id: string }>(`/api/users/${encodeURIComponent(handle)}/contributions`, {
        method: 'POST',
        json: submission,
      }),
  })
}

const LIST_KEY = ['contributions']
const COUNT_KEY = ['contributions', 'count']

/** The signed-in user's pending submissions, oldest first. */
export function useContributions() {
  const { signedIn } = useSession()
  const { data, isPending, error } = useQuery({
    queryKey: LIST_KEY,
    queryFn: () => api<Contribution[]>('/api/contributions'),
    enabled: signedIn,
  })
  return { contributions: data ?? [], loading: isPending, error }
}

/** How many submissions wait for the signed-in user. Zero until it loads. */
export function useContributionsCount() {
  const { signedIn } = useSession()
  const { data } = useQuery({
    queryKey: COUNT_KEY,
    queryFn: () => api<{ count: number }>('/api/contributions/count'),
    enabled: signedIn,
    refetchOnWindowFocus: true,
  })
  return data?.count ?? 0
}

/** Takes a decided submission out of the inbox and its count. */
function useRemoveFromInbox() {
  const queryClient = useQueryClient()
  return (id: string) => {
    queryClient.setQueryData<Contribution[]>(LIST_KEY, (list) =>
      list?.filter((contribution) => contribution.id !== id)
    )
    queryClient.setQueryData<{ count: number }>(COUNT_KEY, (data) =>
      data ? { count: Math.max(0, data.count - 1) } : data
    )
  }
}

export function useRejectContribution() {
  const removeFromInbox = useRemoveFromInbox()
  return useMutation({
    mutationFn: (id: string) =>
      api<{ message: string }>(`/api/contributions/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => removeFromInbox(id),
  })
}

/** Turns a submission into one of the user's recipes, with the status they pick. */
export function usePublishContribution() {
  const queryClient = useQueryClient()
  const removeFromInbox = useRemoveFromInbox()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: RecipeStatus }) =>
      api<{ id: string; title: string }>(`/api/contributions/${id}/publish`, {
        method: 'POST',
        json: { status },
      }),
    onSuccess: (_recipe, { id }) => {
      removeFromInbox(id)
      queryClient.invalidateQueries({ queryKey: ['recipes'] })
      queryClient.invalidateQueries({ queryKey: ['tags'] })
    },
  })
}
