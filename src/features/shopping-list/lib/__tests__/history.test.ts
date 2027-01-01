import { describe, it, expect } from 'vitest'
import { createHistory } from '@/features/shopping-list/lib/history'

describe('createHistory', () => {
  it('undoes and redoes in order', () => {
    const history = createHistory<string>()
    history.push('a')
    history.push('b')

    expect(history.undo('c')).toBe('b')
    expect(history.undo('b')).toBe('a')
    expect(history.undo('a')).toBeUndefined()

    expect(history.redo('a')).toBe('b')
    expect(history.redo('b')).toBe('c')
    expect(history.redo('c')).toBeUndefined()
  })

  it('drops what could be redone when a new change is pushed', () => {
    const history = createHistory<string>()
    history.push('a')
    history.undo('b')
    expect(history.canRedo()).toBe(true)

    history.push('c')
    expect(history.canRedo()).toBe(false)
  })

  it('keeps only the latest entries up to the limit', () => {
    const history = createHistory<number>(3)
    for (let i = 1; i <= 5; i++) history.push(i)

    expect(history.undo(6)).toBe(5)
    expect(history.undo(5)).toBe(4)
    expect(history.undo(4)).toBe(3)
    expect(history.undo(3)).toBeUndefined()
  })

  it('peeks at the next undo without taking it', () => {
    const history = createHistory<string>()
    expect(history.peek()).toBeUndefined()
    history.push('a')
    expect(history.peek()).toBe('a')
    expect(history.canUndo()).toBe(true)
  })

  it('forgets everything on clear', () => {
    const history = createHistory<string>()
    history.push('a')
    history.undo('b')
    history.clear()

    expect(history.canUndo()).toBe(false)
    expect(history.canRedo()).toBe(false)
  })
})
