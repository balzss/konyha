import { describe, expect, it } from 'vitest'
import type { Contribution } from '@shared/types'
import { contributionToDraft } from '../contribution-draft'

const contribution: Contribution = {
  id: 'c1',
  guestName: 'Anna',
  createdAt: '2026-01-01T00:00:00.000Z',
  title: 'Gulyás',
  ingredients: [{ label: '', items: ['500 g beef'] }],
  instructions: ['Simmer.'],
  notes: ['Better the next day'],
  totalTime: '2 h',
  yield: '4',
  allowPublic: true,
}

describe('contributionToDraft', () => {
  it('carries the content and credits the guest', () => {
    const draft = contributionToDraft(contribution)
    expect(draft).toMatchObject({
      title: 'Gulyás',
      ingredients: contribution.ingredients,
      instructions: ['Simmer.'],
      notes: ['Better the next day'],
      totalTime: '2 h',
      yield: '4',
      guestName: 'Anna',
      tags: [],
    })
  })

  it('starts as a development recipe, or private unless the guest agreed to publish', () => {
    expect(contributionToDraft(contribution).status).toBe('development')
    expect(contributionToDraft({ ...contribution, allowPublic: false }).status).toBe(
      'ready_private'
    )
  })
})
