import type { Contribution, RecipeDraft } from '@shared/types'

/** The editor's starting point for a guest's submission. The owner picks the tags. */
export function contributionToDraft(contribution: Contribution): RecipeDraft {
  return {
    title: contribution.title,
    ingredients: contribution.ingredients,
    instructions: contribution.instructions,
    notes: contribution.notes,
    tags: [],
    totalTime: contribution.totalTime,
    yield: contribution.yield,
    status: contribution.allowPublic ? 'development' : 'ready_private',
    guestName: contribution.guestName,
  }
}
