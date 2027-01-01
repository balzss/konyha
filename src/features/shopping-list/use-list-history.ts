import { useCallback, useMemo, useRef, useState } from 'react'
import { createHistory, type History } from './lib/history'

/**
 * Undo and redo stacks that live as long as the page. The stacks are plain data, so a change to them
 * doesn't render on its own; `canUndo` and `canRedo` are state that each change refreshes.
 */
export function useListHistory<T>() {
  const history = useRef<History<T>>(null)
  history.current ??= createHistory<T>()
  const [can, setCan] = useState({ undo: false, redo: false })

  const wrap = useCallback(
    <A extends unknown[], R>(action: (h: History<T>, ...args: A) => R) =>
      (...args: A): R => {
        const h = history.current!
        const result = action(h, ...args)
        setCan({ undo: h.canUndo(), redo: h.canRedo() })
        return result
      },
    []
  )

  const actions = useMemo(
    () => ({
      push: wrap((h, entry: T) => h.push(entry)),
      undo: wrap((h, current: T) => h.undo(current)),
      redo: wrap((h, current: T) => h.redo(current)),
      clear: wrap((h) => h.clear()),
      peek: () => history.current!.peek(),
    }),
    [wrap]
  )

  return { ...actions, canUndo: can.undo, canRedo: can.redo }
}
