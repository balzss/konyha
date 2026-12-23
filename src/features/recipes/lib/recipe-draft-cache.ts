import { isGroupData } from '@shared/ingredients'
import type { RecipeDraft } from '@shared/types'

const STORAGE_KEY = 'konyha:new-recipe-draft'

const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

/** Calls `listener` when the draft is saved or cleared, here or in another tab. Returns the unsubscribe. */
export function subscribeRecipeDraft(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener()
  }
  listeners.add(listener)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

/** Whether a draft is stored. Cheaper than `loadRecipeDraft`, which parses and checks it. */
export function hasRecipeDraft() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null
  } catch {
    return false
  }
}

/** Reads the unsaved new-recipe draft kept on this device, if any. */
export function loadRecipeDraft(): RecipeDraft | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return null
    const draft = JSON.parse(stored) as RecipeDraft
    // A draft saved by an older version may not match the current shape
    return Array.isArray(draft.ingredients) && draft.ingredients.every(isGroupData) ? draft : null
  } catch {
    return null
  }
}

/** Keeps the draft on this device. Storage can be blocked or full, so failures are ignored. */
export function saveRecipeDraft(draft: RecipeDraft) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
    notify()
  } catch {
    // Losing the draft cache is not worth interrupting the user
  }
}

const WRITE_DELAY_MS = 500
let pendingWrite: { draft: RecipeDraft | null } | null = null
let writeTimer: ReturnType<typeof setTimeout> | undefined

/**
 * Keeps the draft after the user pauses typing. `null` means there is nothing to keep, so the
 * stored draft goes away.
 */
export function scheduleRecipeDraft(draft: RecipeDraft | null) {
  pendingWrite = { draft }
  clearTimeout(writeTimer)
  writeTimer = setTimeout(flushRecipeDraft, WRITE_DELAY_MS)
}

/** Writes a waiting draft now. Call when the page is hidden or left, so the last edits survive. */
export function flushRecipeDraft() {
  clearTimeout(writeTimer)
  const write = pendingWrite
  pendingWrite = null
  if (!write) return
  if (write.draft) saveRecipeDraft(write.draft)
  else clearRecipeDraft()
}

/** Call after saving, on discard, and on sign-out so the next visitor doesn't see it. */
export function clearRecipeDraft() {
  // A write still waiting would bring the draft back
  clearTimeout(writeTimer)
  pendingWrite = null
  try {
    localStorage.removeItem(STORAGE_KEY)
    notify()
  } catch {
    // Nothing to clear
  }
}
