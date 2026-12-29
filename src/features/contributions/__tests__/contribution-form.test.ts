import { describe, expect, it } from 'vitest'
import { contributionProblem } from '../contribution-form'

const draft = { title: 'Soup', ingredients: [{ label: '', items: ['carrot'] }] }

describe('contributionProblem', () => {
  it('accepts a name, a title and an ingredient', () => {
    expect(contributionProblem('Anna', draft)).toBeNull()
  })

  it('asks for a name first, then a title, then an ingredient', () => {
    expect(contributionProblem(' ', { title: '', ingredients: [] })).toBe('name')
    expect(contributionProblem('Anna', { title: ' ', ingredients: [] })).toBe('title')
    expect(contributionProblem('Anna', { ...draft, ingredients: [] })).toBe('ingredients')
  })

  it('does not count blank ingredient lines', () => {
    const blank = { ...draft, ingredients: [{ label: 'Base', items: ['', '  '] }] }
    expect(contributionProblem('Anna', blank)).toBe('ingredients')
  })
})
