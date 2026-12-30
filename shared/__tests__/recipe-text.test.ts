import { describe, it, expect } from 'vitest'
import { recipeToText } from '../recipe-text'

const labels = { ingredients: 'Ingredients', instructions: 'Instructions' }

describe('recipeToText', () => {
  it('writes a readable recipe without frontmatter or notes', () => {
    const text = recipeToText(
      {
        title: 'Pancakes',
        yield: '4 servings',
        ingredients: [
          { label: 'Dough', items: ['flour', 'eggs'] },
          { label: 'Sauce', items: ['tomato'] },
        ],
        instructions: ['Mix.', 'Fry.'],
      },
      labels,
      '30 mins'
    )
    expect(text).toBe(
      [
        '# Pancakes',
        '',
        '4 servings · 30 mins',
        '',
        '## Ingredients',
        '',
        '### Dough',
        '- flour',
        '- eggs',
        '',
        '### Sauce',
        '- tomato',
        '',
        '## Instructions',
        '',
        '1. Mix.',
        '',
        '2. Fry.',
      ].join('\n')
    )
  })

  it('leaves out the details line and empty sections', () => {
    const text = recipeToText(
      { title: 'Toast', yield: null, ingredients: [], instructions: ['Toast it.'] },
      labels,
      ''
    )
    expect(text).toBe('# Toast\n\n## Instructions\n\n1. Toast it.')
  })
})
