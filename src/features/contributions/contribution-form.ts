import type { ContributionDraft } from '@shared/types'

export type ContributionProblem = 'name' | 'title' | 'ingredients'

/** What a guest still has to fill in before the form can go, or null when it's ready. */
export function contributionProblem(
  guestName: string,
  draft: Pick<ContributionDraft, 'title' | 'ingredients'>
): ContributionProblem | null {
  if (!guestName.trim()) return 'name'
  if (!draft.title.trim()) return 'title'
  const hasIngredient = draft.ingredients.some((group) =>
    group.items.some((item) => item.trim() !== '')
  )
  return hasIngredient ? null : 'ingredients'
}
