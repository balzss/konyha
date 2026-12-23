import { useSyncExternalStore } from 'react'
import { hasRecipeDraft, subscribeRecipeDraft } from '@/features/recipes/lib/recipe-draft-cache'

/** True while an unsaved new-recipe draft is kept on this device. */
export function useHasRecipeDraft() {
  return useSyncExternalStore(subscribeRecipeDraft, hasRecipeDraft, () => false)
}
