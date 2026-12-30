import type { LocalBackend } from './local-backend'

type Request = LocalBackend['request']

async function post<T>(request: Request, path: string, body: unknown): Promise<T> {
  const response = await request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return response.json() as Promise<T>
}

/**
 * Adds one recipe, so a first-time visitor sees what a saved recipe looks like. It goes through
 * the API like any recipe, and it shows what the recipe page offers: grouped ingredients, steps,
 * a yield and time, a note and tags.
 */
export async function seedSampleRecipe(request: Request) {
  const soup = await post<{ id: string }>(request, '/api/tags', { displayName: 'Soup' })
  const vegetarian = await post<{ id: string }>(request, '/api/tags', {
    displayName: 'Vegetarian',
  })
  await post(request, '/api/recipes', [
    {
      title: 'Tomato and white bean soup',
      status: 'ready_private',
      yield: '4',
      totalTime: '0:40',
      tags: [{ id: soup.id }, { id: vegetarian.id }],
      ingredients: [
        {
          label: 'Soup',
          items: [
            '2 tbsp olive oil',
            '1 onion, chopped',
            '3 cloves garlic, sliced',
            '1 can (400 g) chopped tomatoes',
            '1 can (400 g) white beans, drained',
            '500 ml vegetable stock',
            'salt and pepper',
          ],
        },
        {
          label: 'To serve',
          items: ['a handful of basil leaves', 'crusty bread', 'grated hard cheese'],
        },
      ],
      instructions: [
        'Warm the oil in a pot over medium heat. Cook the onion for 5 minutes, until soft.',
        'Add the garlic and cook for 1 minute.',
        'Stir in the tomatoes, beans and stock. Bring to a boil, then simmer for 20 minutes.',
        'Mash a few beans against the side of the pot to thicken the soup. Season to taste.',
        'Ladle into bowls and top with basil and cheese. Serve with bread.',
      ],
      notes: ['It tastes even better the next day. Keeps for 4 days in the fridge.'],
    },
  ])
}
