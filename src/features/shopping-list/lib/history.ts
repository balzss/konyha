export const HISTORY_LIMIT = 20

export type History<T> = {
  /** Remember the state before a change. A new change drops whatever could be redone. */
  push: (entry: T) => void
  /** Steps back and returns the earlier state, or undefined when there is none. `current` becomes redoable. */
  undo: (current: T) => T | undefined
  /** Steps forward and returns the later state, or undefined when there is none. `current` becomes undoable. */
  redo: (current: T) => T | undefined
  /** The state the next undo would return */
  peek: () => T | undefined
  clear: () => void
  canUndo: () => boolean
  canRedo: () => boolean
}

export function createHistory<T>(limit = HISTORY_LIMIT): History<T> {
  let past: T[] = []
  let future: T[] = []

  const remember = (stack: T[], entry: T) => {
    stack.push(entry)
    if (stack.length > limit) stack.shift()
  }

  return {
    push: (entry) => {
      remember(past, entry)
      future = []
    },
    undo: (current) => {
      const entry = past.pop()
      if (entry === undefined) return undefined
      remember(future, current)
      return entry
    },
    redo: (current) => {
      const entry = future.pop()
      if (entry === undefined) return undefined
      remember(past, current)
      return entry
    },
    peek: () => past[past.length - 1],
    clear: () => {
      past = []
      future = []
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  }
}
