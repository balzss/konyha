import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'
import type { ContributionDraft } from '@shared/types'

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
