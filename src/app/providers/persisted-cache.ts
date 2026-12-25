import { del } from 'idb-keyval'
import { clearRecipeDraft } from '@/features/recipes/lib/recipe-draft-cache'
import { clearPendingShoppingList } from '@/features/shopping-list/pending-shopping-list'

export const CACHE_KEY = 'konyha-query-cache'

/** The service worker's copy of the recipe, tag and config responses (see vite.config.ts) */
const API_CACHE = 'api-cache'

/**
 * Drops everything kept on this device for the current user, so the next person on it doesn't see
 * it: the persisted query cache, the unsaved new recipe, the shopping list waiting to sync and the
 * service worker's cached API responses.
 */
export const clearPersistedCache = () => {
  clearRecipeDraft()
  return Promise.all([
    del(CACHE_KEY),
    clearPendingShoppingList(),
    typeof caches === 'undefined' ? undefined : caches.delete(API_CACHE),
  ])
}
