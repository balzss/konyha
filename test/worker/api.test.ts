import { describe, expect, it } from 'vitest'
import app from '../../worker'
import {
  DEFAULT_BOTTOM_NAV,
  DEFAULT_FEATURES,
  type FeatureKey,
  type Features,
} from '../../shared/types'
import { asEditor, call, testEnv } from './helpers'

type Tag = { id: string; displayName: string }
type Recipe = {
  id: string
  title: string
  tags: Tag[]
  archived: boolean
  status: 'development' | 'ready_private' | 'ready_public'
  totalTime: string | null
  notes: string[]
  ingredients: Array<{ label: string; items: string[] }>
  instructions: string[]
  updatedAt: string
}

const recipeBody = (overrides: Record<string, unknown> = {}) => ({
  title: 'Pancakes',
  ingredients: [{ label: '', items: ['flour', 'milk'] }],
  instructions: ['mix', 'fry'],
  tags: [],
  totalTime: '0:20',
  yield: '4',
  ...overrides,
})

async function createTag(displayName: string): Promise<Tag> {
  const response = await asEditor('/api/tags', { method: 'POST', json: { displayName } })
  expect(response.status).toBe(201)
  return response.json()
}

// Public by default, so a visitor can read what the tests create. Pass a status to change that.
async function createRecipe(overrides: Record<string, unknown> = {}): Promise<Recipe> {
  const response = await asEditor('/api/recipes', {
    method: 'POST',
    json: [recipeBody({ status: 'ready_public', ...overrides })],
  })
  expect(response.status).toBe(201)
  return ((await response.json()) as Recipe[])[0]
}

describe('recipes', () => {
  it('starts recipes in development and lets the editor mark them ready', async () => {
    const response = await asEditor('/api/recipes', { method: 'POST', json: [recipeBody()] })
    const created = ((await response.json()) as Recipe[])[0]
    expect(created.status).toBe('development')

    const marked = await asEditor(`/api/recipes/${created.id}`, {
      method: 'PUT',
      json: recipeBody({ status: 'ready_public' }),
    })
    expect(((await marked.json()) as Recipe).status).toBe('ready_public')

    // A save that doesn't mention the status leaves it alone
    const patched = await asEditor('/api/recipes', {
      method: 'PATCH',
      json: { ids: [created.id], data: { title: 'Renamed' } },
    })
    expect(((await patched.json()) as Recipe[])[0].status).toBe('ready_public')
  })

  it('keeps updatedAt when only the status changes', async () => {
    const created = await createRecipe({ status: 'development' })
    await new Promise((resolve) => setTimeout(resolve, 5))

    const patched = await asEditor('/api/recipes', {
      method: 'PATCH',
      json: { ids: [created.id], data: { status: 'ready_private' } },
    })
    const [recipe] = (await patched.json()) as Recipe[]
    expect(recipe.status).toBe('ready_private')
    expect(recipe.updatedAt).toBe(created.updatedAt)
  })

  it('keeps ingredients, instructions and tags when a patch leaves them out', async () => {
    const tag = await createTag('patch-kept')
    const created = await createRecipe({ tags: [{ id: tag.id }] })

    const patched = await asEditor('/api/recipes', {
      method: 'PATCH',
      json: { ids: [created.id], data: { archived: true } },
    })
    const [recipe] = (await patched.json()) as Recipe[]
    expect(recipe.archived).toBe(true)
    expect(recipe.ingredients).toEqual(created.ingredients)
    expect(recipe.instructions).toEqual(['mix', 'fry'])
    expect(recipe.tags.map((t) => t.id)).toEqual([tag.id])
  })

  it('starts with no notes', async () => {
    const created = await createRecipe()
    expect(created.notes).toEqual([])
  })

  it('stores notes and keeps them when a save leaves them out', async () => {
    const created = await createRecipe({ notes: ['use less salt', 'from Grandma'] })
    expect(created.notes).toEqual(['use less salt', 'from Grandma'])

    // The markdown editor saves without notes. That must not wipe them.
    const saved = await asEditor(`/api/recipes/${created.id}`, {
      method: 'PUT',
      json: recipeBody({ title: 'Renamed' }),
    })
    expect(((await saved.json()) as Recipe).notes).toEqual(['use less salt', 'from Grandma'])

    const cleared = await asEditor(`/api/recipes/${created.id}`, {
      method: 'PUT',
      json: recipeBody({ notes: [] }),
    })
    expect(((await cleared.json()) as Recipe).notes).toEqual([])
  })

  it('hides notes from visitors but not from the editor', async () => {
    const created = await createRecipe({ notes: ['private tip'] })

    const visitor = (await (await call('/api/recipes')).json()) as Recipe[]
    expect(visitor.find((r) => r.id === created.id)?.notes).toEqual([])

    const editor = (await (await asEditor('/api/recipes')).json()) as Recipe[]
    expect(editor.find((r) => r.id === created.id)?.notes).toEqual(['private tip'])
  })

  it('answers 304 when the recipe list has not changed', async () => {
    const created = await createRecipe({ status: 'development' })
    await createRecipe()
    const first = await call('/api/recipes')
    const tag = first.headers.get('ETag')
    expect(tag).toBeTruthy()

    const again = await call('/api/recipes', { headers: { 'If-None-Match': tag! } })
    expect(again.status).toBe(304)

    // A status change doesn't touch updatedAt, but it still changes the list
    await asEditor('/api/recipes', {
      method: 'PATCH',
      json: { ids: [created.id], data: { status: 'ready_public' } },
    })
    const changed = await call('/api/recipes', { headers: { 'If-None-Match': tag! } })
    expect(changed.status).toBe(200)
  })

  it('gives the editor a different ETag than a visitor when notes differ', async () => {
    await createRecipe({ notes: ['private tip'] })
    const visitor = await call('/api/recipes')
    const editor = await asEditor('/api/recipes')
    expect(editor.headers.get('ETag')).not.toBe(visitor.headers.get('ETag'))
  })

  it('rejects an unknown status', async () => {
    const response = await asEditor('/api/recipes', {
      method: 'POST',
      json: [recipeBody({ status: 'done' })],
    })
    expect(response.status).toBe(400)
  })

  it('creates a recipe with tags and lists it publicly', async () => {
    const tag = await createTag('breakfast')
    const created = await createRecipe({ tags: [{ id: tag.id }] })

    expect(created.id).toMatch(/^[a-z0-9]{8}$/)
    expect(created.tags).toEqual([tag])

    const list = (await (await call('/api/recipes')).json()) as Recipe[]
    expect(list.find((recipe) => recipe.id === created.id)?.title).toBe('Pancakes')
  })

  it('filters by archived', async () => {
    const live = await createRecipe({ title: 'live' })
    const archived = await createRecipe({ title: 'old', archived: true })

    const onlyArchived = (await (await asEditor('/api/recipes?archived=true')).json()) as Recipe[]
    const onlyLive = (await (await asEditor('/api/recipes?archived=false')).json()) as Recipe[]

    expect(onlyArchived.map((r) => r.id)).toContain(archived.id)
    expect(onlyArchived.map((r) => r.id)).not.toContain(live.id)
    expect(onlyLive.map((r) => r.id)).toContain(live.id)
    expect(onlyLive.map((r) => r.id)).not.toContain(archived.id)
  })

  it('replaces fields and tags on update, keeping createdAt', async () => {
    const tagA = await createTag('a-tag')
    const tagB = await createTag('b-tag')
    const created = await createRecipe({ tags: [{ id: tagA.id }] })

    const response = await asEditor(`/api/recipes/${created.id}`, {
      method: 'PUT',
      json: recipeBody({ title: 'Crepes', totalTime: null, tags: [{ id: tagB.id }] }),
    })
    const updated = (await response.json()) as Recipe & { createdAt: string }

    expect(response.status).toBe(200)
    expect(updated.title).toBe('Crepes')
    expect(updated.totalTime).toBeNull()
    expect(updated.tags).toEqual([tagB])
    expect(updated.createdAt).toBe((created as Recipe & { createdAt: string }).createdAt)
  })

  it('bulk-archives with PATCH', async () => {
    const one = await createRecipe({ title: 'one' })
    const two = await createRecipe({ title: 'two' })

    const response = await asEditor('/api/recipes', {
      method: 'PATCH',
      json: { ids: [one.id, two.id, 'missing1'], data: { archived: true } },
    })
    const updated = (await response.json()) as Recipe[]

    expect(updated.map((r) => r.id).sort()).toEqual([one.id, two.id].sort())
    expect(updated.every((r) => r.archived)).toBe(true)
  })

  it('returns 404 for a missing recipe', async () => {
    const put = await asEditor('/api/recipes/nope1234', { method: 'PUT', json: recipeBody() })
    const del = await asEditor('/api/recipes/nope1234', { method: 'DELETE' })
    expect(put.status).toBe(404)
    expect(del.status).toBe(404)
  })

  it('deletes a recipe', async () => {
    const created = await createRecipe()
    expect((await asEditor(`/api/recipes/${created.id}`, { method: 'DELETE' })).status).toBe(200)
    const list = (await (await call('/api/recipes')).json()) as Recipe[]
    expect(list.map((r) => r.id)).not.toContain(created.id)
  })

  it('saves a recipe without ingredients or instructions', async () => {
    const response = await asEditor('/api/recipes', {
      method: 'POST',
      json: [{ title: 'Just a title' }],
    })
    expect(response.status).toBe(201)
    const [recipe] = (await response.json()) as Array<Recipe & Record<string, unknown>>
    expect(recipe.ingredients).toEqual([])
    expect(recipe.instructions).toEqual([])
  })

  it('keeps ingredient groups and cleans up empty entries', async () => {
    const created = await createRecipe({
      ingredients: [
        { label: ' Dough ', items: ['flour', ' ', 'water '] },
        { label: '', items: [] },
        { label: 'Sauce', items: ['tomato'] },
      ],
    })
    expect(created.ingredients).toEqual([
      { label: 'Dough', items: ['flour', 'water'] },
      { label: 'Sauce', items: ['tomato'] },
    ])
    const fetched = (await (await call(`/api/recipes/${created.id}`)).json()) as Recipe
    expect(fetched.ingredients).toEqual(created.ingredients)
  })

  it('writes ingredient group labels into the markdown export', async () => {
    const created = await createRecipe({
      ingredients: [
        { label: 'Dough', items: ['flour'] },
        { label: 'Sauce', items: ['tomato'] },
      ],
    })
    const markdown = await (await call(`/api/recipes/${created.id}.md`)).text()
    expect(markdown).toContain('### Dough\n- flour\n### Sauce\n- tomato')
  })

  it('rejects malformed ingredient groups', async () => {
    for (const ingredients of [['flour'], [{ label: 1, items: [] }], [{ label: 'x' }]]) {
      const response = await asEditor('/api/recipes', {
        method: 'POST',
        json: [recipeBody({ ingredients })],
      })
      expect(response.status).toBe(400)
    }
  })

  it('rejects invalid payloads', async () => {
    const empty = await asEditor('/api/recipes', { method: 'POST', json: [] })
    const notArray = await asEditor('/api/recipes', { method: 'POST', json: recipeBody() })
    const noTitle = await asEditor('/api/recipes', {
      method: 'POST',
      json: [recipeBody({ title: '   ' })],
    })
    const badTag = await asEditor('/api/recipes', {
      method: 'POST',
      json: [recipeBody({ tags: [{ id: 'does-not-exist' }] })],
    })
    expect([empty.status, notArray.status, noTitle.status, badTag.status]).toEqual([
      400, 400, 400, 400,
    ])
  })

  it('treats a malformed body as a 400', async () => {
    const { default: app } = await import('../../worker')
    const { testEnv, makeToken } = await import('./helpers')
    const response = await app.request(
      'https://knyh.test/api/recipes',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `CF_Authorization=${await makeToken()}`,
        },
        body: '{not json',
      },
      testEnv
    )
    expect(response.status).toBe(400)
  })
})

describe('tags', () => {
  it('rejects duplicate names case-insensitively', async () => {
    await createTag('Dessert')
    const response = await asEditor('/api/tags', {
      method: 'POST',
      json: { displayName: 'dessert' },
    })
    expect(response.status).toBe(409)
  })

  it('renames a tag, allowing a change of case on itself', async () => {
    const tag = await createTag('soup')
    const response = await asEditor(`/api/tags/${tag.id}`, {
      method: 'PATCH',
      json: { displayName: 'Soup' },
    })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ id: tag.id, displayName: 'Soup' })
  })

  it('normalizes whitespace in names before saving and comparing', async () => {
    const tag = await createTag('  slow   cooker ')
    expect(tag.displayName).toBe('slow cooker')

    const response = await asEditor('/api/tags', {
      method: 'POST',
      json: { displayName: 'Slow cooker' },
    })
    expect(response.status).toBe(409)
  })

  it('rejects empty and over-long names', async () => {
    for (const displayName of ['   ', 'x'.repeat(101)]) {
      const response = await asEditor('/api/tags', { method: 'POST', json: { displayName } })
      expect(response.status).toBe(400)
    }
  })

  it('refuses to rename a tag to a name that is taken', async () => {
    await createTag('Lunch')
    const other = await createTag('Dinner')
    const response = await asEditor(`/api/tags/${other.id}`, {
      method: 'PATCH',
      json: { displayName: 'lunch' },
    })
    expect(response.status).toBe(409)
  })

  it('returns 404 when renaming a missing tag', async () => {
    const response = await asEditor('/api/tags/missing', {
      method: 'PATCH',
      json: { displayName: 'Anything' },
    })
    expect(response.status).toBe(404)
  })

  it('removes a deleted tag from its recipes', async () => {
    const tag = await createTag('temporary')
    const recipe = await createRecipe({ tags: [{ id: tag.id }] })

    expect((await asEditor(`/api/tags/${tag.id}`, { method: 'DELETE' })).status).toBe(200)

    const list = (await (await call('/api/recipes')).json()) as Recipe[]
    expect(list.find((r) => r.id === recipe.id)?.tags).toEqual([])
  })
})

describe('config', () => {
  it('returns defaults and merges partial updates', async () => {
    const before = (await (await call('/api/config')).json()) as Record<string, unknown>
    expect(before.language).toBe('en')

    const response = await asEditor('/api/config', {
      method: 'PATCH',
      json: { language: 'hu' },
    })
    expect(await response.json()).toMatchObject({ language: 'hu' })

    const after = (await asEditor('/api/config', {
      method: 'PATCH',
      json: { features: { archive: true } },
    }).then((r) => r.json())) as Record<string, unknown>
    expect(after).toMatchObject({ language: 'hu', features: { archive: true } })
  })

  it('has no site name, and ignores one sent by an older client', async () => {
    const response = await asEditor('/api/config', { method: 'PATCH', json: { name: 'Home' } })
    expect(response.status).toBe(200)
    expect(await response.json()).not.toHaveProperty('name')
    expect(await (await call('/api/config')).json()).not.toHaveProperty('name')
  })

  it('rejects unsupported values', async () => {
    const response = await asEditor('/api/config', { method: 'PATCH', json: { language: 'xx' } })
    expect(response.status).toBe(400)
  })

  it('starts with the default features and keeps the ones a patch leaves out', async () => {
    const before = (await (await call('/api/config')).json()) as { features: Features }
    expect(before.features).toEqual(DEFAULT_FEATURES)

    const patched = (await asEditor('/api/config', {
      method: 'PATCH',
      json: { features: { ideas: false, archive: true } },
    }).then((r) => r.json())) as { features: Features }
    expect(patched.features).toEqual({ ...DEFAULT_FEATURES, ideas: false, archive: true })

    const after = (await asEditor('/api/config', {
      method: 'PATCH',
      json: { features: { ideas: true } },
    }).then((r) => r.json())) as { features: Features }
    expect(after.features).toEqual({ ...DEFAULT_FEATURES, archive: true })
  })

  it('rejects unknown or non-boolean feature values', async () => {
    const notBoolean = await asEditor('/api/config', {
      method: 'PATCH',
      json: { features: { ideas: 'no' } },
    })
    expect(notBoolean.status).toBe(400)
  })

  it('starts with the default bottom bar and replaces it on patch', async () => {
    const read = async () =>
      ((await (await asEditor('/api/config')).json()) as { bottomNav: FeatureKey[] }).bottomNav
    expect(await read()).toEqual(DEFAULT_BOTTOM_NAV)

    const patched = await asEditor('/api/config', {
      method: 'PATCH',
      json: { bottomNav: ['knowledge', 'contributions'] },
    })
    expect(((await patched.json()) as { bottomNav: FeatureKey[] }).bottomNav).toEqual([
      'knowledge',
      'contributions',
    ])
    expect(await read()).toEqual(['knowledge', 'contributions'])

    await asEditor('/api/config', { method: 'PATCH', json: { bottomNav: [] } })
    expect(await read()).toEqual([])
  })

  it('rejects a bottom bar with too many, unknown or repeated features', async () => {
    for (const bottomNav of [
      ['shoppingList', 'ideas', 'knowledge', 'contributions'],
      ['archive'],
      ['nonsense'],
      ['ideas', 'ideas'],
    ]) {
      const response = await asEditor('/api/config', { method: 'PATCH', json: { bottomNav } })
      expect(response.status).toBe(400)
    }
  })

  it('round trips the bottom bar through export and import, and leaves it alone for old files', async () => {
    const read = async () =>
      ((await (await asEditor('/api/config')).json()) as { bottomNav: FeatureKey[] }).bottomNav
    await asEditor('/api/config', { method: 'PATCH', json: { bottomNav: ['knowledge'] } })
    const exported = (await (await asEditor('/api/export')).json()) as {
      userConfig: { bottomNav: FeatureKey[] }
    }
    expect(exported.userConfig.bottomNav).toEqual(['knowledge'])

    await asEditor('/api/config', { method: 'PATCH', json: { bottomNav: ['ideas'] } })
    const oldFile = { recipes: [], tags: [], userConfig: { language: 'en' } }
    expect((await asEditor('/api/import', { method: 'POST', json: oldFile })).status).toBe(200)
    expect(await read()).toEqual(['ideas'])

    expect((await asEditor('/api/import', { method: 'POST', json: exported })).status).toBe(200)
    expect(await read()).toEqual(['knowledge'])
  })

  it('round trips the features through export and import, and leaves them alone for old files', async () => {
    const read = async () =>
      ((await (await asEditor('/api/config')).json()) as { features: Features }).features
    await asEditor('/api/config', { method: 'PATCH', json: { features: { archive: true } } })
    const exported = (await (await asEditor('/api/export')).json()) as {
      userConfig: { features: Features }
    }
    expect(exported.userConfig.features.archive).toBe(true)

    await asEditor('/api/config', { method: 'PATCH', json: { features: { archive: false } } })
    const oldFile = { recipes: [], tags: [], userConfig: { language: 'en' } }
    expect((await asEditor('/api/import', { method: 'POST', json: oldFile })).status).toBe(200)
    expect((await read()).archive).toBe(false)

    expect((await asEditor('/api/import', { method: 'POST', json: exported })).status).toBe(200)
    expect((await read()).archive).toBe(true)
  })

  it('never lets an imported file turn contributions on', async () => {
    const file = {
      recipes: [],
      tags: [],
      userConfig: { language: 'en', features: { contributions: true, ideas: false } },
    }
    expect((await asEditor('/api/import', { method: 'POST', json: file })).status).toBe(200)
    const config = (await (await asEditor('/api/config')).json()) as { features: Features }
    expect(config.features.contributions).toBe(false)
    expect(config.features.ideas).toBe(false)
  })
})

describe('shopping list', () => {
  it('stores items in order and replaces them on write', async () => {
    const items = [
      { text: 'milk', checked: false },
      { text: 'eggs', checked: true },
    ]
    expect((await asEditor('/api/shopping-list', { method: 'PUT', json: items })).status).toBe(200)
    expect(await (await asEditor('/api/shopping-list')).json()).toEqual(items)

    await asEditor('/api/shopping-list', {
      method: 'PUT',
      json: [{ text: 'bread', checked: false }],
    })
    expect(await (await asEditor('/api/shopping-list')).json()).toEqual([
      { text: 'bread', checked: false },
    ])
  })
})

describe('knowledge', () => {
  type Entry = {
    id: string
    title: string
    summary: string
    keywords: string
    body: string
    createdAt: string
    updatedAt: string
  }
  const send = (path: string, method: string, json?: unknown) => asEditor(path, { method, json })
  const createEntry = async (json: Record<string, unknown> = {}) => {
    const response = await send('/api/knowledge', 'POST', {
      title: 'Potatoes',
      summary: 'Waxy or floury.',
      keywords: 'burgonya',
      body: '# Types',
      ...json,
    })
    expect(response.status).toBe(201)
    return (await response.json()) as Entry
  }

  it('creates, reads, updates and deletes an entry', async () => {
    const entry = await createEntry({
      title: '  Rice  ',
      summary: ' Two to one. ',
      keywords: ' rizs ',
    })
    expect(entry).toMatchObject({
      title: 'Rice',
      summary: 'Two to one.',
      keywords: 'rizs',
      body: '# Types',
    })

    const fetched = await (await asEditor(`/api/knowledge/${entry.id}`)).json()
    expect(fetched).toEqual(entry)

    const updated = (await (
      await send(`/api/knowledge/${entry.id}`, 'PUT', {
        title: 'Rice ratio',
        summary: '',
        keywords: '',
        body: '1:2',
      })
    ).json()) as Entry
    expect(updated).toMatchObject({ title: 'Rice ratio', summary: '', keywords: '', body: '1:2' })
    expect(updated.createdAt).toBe(entry.createdAt)

    expect((await send(`/api/knowledge/${entry.id}`, 'DELETE')).status).toBe(200)
    expect((await asEditor(`/api/knowledge/${entry.id}`)).status).toBe(404)
    expect((await send(`/api/knowledge/${entry.id}`, 'DELETE')).status).toBe(404)
    expect(
      (await send(`/api/knowledge/${entry.id}`, 'PUT', { title: 'x', keywords: '', body: '' }))
        .status
    ).toBe(404)
  })

  // Other tests in the file leave entries behind, so look at the order of the ones named
  const listIds = async (...only: string[]) =>
    ((await (await asEditor('/api/knowledge')).json()) as Entry[])
      .map((e) => e.id)
      .filter((id) => only.length === 0 || only.includes(id))

  it('puts a new entry first and keeps an edited one in place', async () => {
    const first = await createEntry({ title: 'First' })
    const second = await createEntry({ title: 'Second' })
    expect(await listIds(first.id, second.id)).toEqual([second.id, first.id])

    await send(`/api/knowledge/${first.id}`, 'PUT', { title: 'First', keywords: '', body: 'x' })
    expect(await listIds(first.id, second.id)).toEqual([second.id, first.id])
  })

  it('reorders the entries and keeps ones left out after the listed ones', async () => {
    const a = await createEntry({ title: 'A' })
    const b = await createEntry({ title: 'B' })
    const c = await createEntry({ title: 'C' })
    expect(await listIds(a.id, b.id, c.id)).toEqual([c.id, b.id, a.id])

    const response = await send('/api/knowledge/order', 'PUT', { ids: [a.id, c.id] })
    expect(response.status).toBe(200)
    expect(await listIds(a.id, b.id, c.id)).toEqual([a.id, c.id, b.id])

    // A new entry still lands on top
    const d = await createEntry({ title: 'D' })
    expect((await listIds())[0]).toBe(d.id)
  })

  it('enforces the length limits', async () => {
    const rejected = async (json: Record<string, unknown>) =>
      (await send('/api/knowledge', 'POST', { title: 'ok', keywords: '', body: '', ...json }))
        .status
    expect(await rejected({ title: '   ' })).toBe(400)
    expect(await rejected({ title: 'a'.repeat(201) })).toBe(400)
    expect(await rejected({ summary: 'a'.repeat(301) })).toBe(400)
    expect(await rejected({ keywords: 'a'.repeat(201) })).toBe(400)
    expect(await rejected({ body: 'a'.repeat(20001) })).toBe(400)
    expect(
      await rejected({
        title: 'a'.repeat(200),
        summary: 'a'.repeat(300),
        keywords: 'a'.repeat(200),
      })
    ).toBe(201)
  })

  it('defaults a missing summary to empty', async () => {
    const response = await send('/api/knowledge', 'POST', { title: 'No summary' })
    expect(((await response.json()) as Entry).summary).toBe('')
  })

  it('round-trips entries with their summary and keywords through export and import', async () => {
    const entry = await createEntry({ title: 'Roundtrip entry', keywords: 'kulcsszó' })
    const exported = await (await asEditor('/api/export')).json()
    expect((exported as { knowledge: Entry[] }).knowledge).toContainEqual(entry)

    await send('/api/knowledge/' + entry.id, 'DELETE')
    expect((await asEditor('/api/import', { method: 'POST', json: exported })).status).toBe(200)
    expect(await (await asEditor('/api/export')).json()).toEqual(exported)
  })

  it('accepts an import file without entries and clears the existing ones', async () => {
    await createEntry({ title: 'Gone after import' })
    const response = await asEditor('/api/import', {
      method: 'POST',
      json: { recipes: [], tags: [], userConfig: { language: 'en' } },
    })
    expect(response.status).toBe(200)
    expect(await (await asEditor('/api/knowledge')).json()).toEqual([])
  })
})

describe('import and export', () => {
  it('round-trips the library', async () => {
    const tag = await createTag('roundtrip')
    await createRecipe({ title: 'Keep me', tags: [{ id: tag.id }] })
    await asEditor('/api/shopping-list', {
      method: 'PUT',
      json: [{ text: 'salt', checked: false }],
    })

    const exported = await (await asEditor('/api/export')).json()

    // Wipe by importing an empty library, then restore from the export
    const empty = await asEditor('/api/import', {
      method: 'POST',
      json: { recipes: [], tags: [], userConfig: { language: 'en' } },
    })
    expect(empty.status).toBe(200)
    expect(await (await call('/api/recipes')).json()).toEqual([])

    const restored = await asEditor('/api/import', { method: 'POST', json: exported })
    expect(restored.status).toBe(200)
    expect(await (await asEditor('/api/export')).json()).toEqual(exported)
  })

  it('accepts the legacy file format', async () => {
    const response = await asEditor('/api/import', {
      method: 'POST',
      json: {
        recipes: [
          {
            id: 'legacy01',
            title: 'Old format',
            ingredients: [{ label: '', items: ['a'] }],
            instructions: ['b'],
            tags: ['t1'],
            metadata: { totalTime: '1:00', yield: '2' },
            createdAt: '2025-01-01T00:00:00.000Z',
            lastModified: '2025-02-01T00:00:00.000Z',
          },
        ],
        tags: [{ id: 't1', displayName: 'legacy' }],
        userConfig: { name: 'x', theme: 'dark', language: 'en' },
      },
    })
    expect(response.status).toBe(200)

    const list = (await (await call('/api/recipes')).json()) as (Recipe & { yield: string })[]
    expect(list[0]).toMatchObject({
      id: 'legacy01',
      totalTime: '1:00',
      yield: '2',
      tags: [{ id: 't1', displayName: 'legacy' }],
      updatedAt: '2025-02-01T00:00:00.000Z',
    })
  })

  it('rejects malformed and duplicate data', async () => {
    const malformed = await asEditor('/api/import', { method: 'POST', json: { recipes: 'nope' } })
    const duplicate = await asEditor('/api/import', {
      method: 'POST',
      json: {
        recipes: [],
        tags: [
          { id: 'same', displayName: 'a' },
          { id: 'same', displayName: 'b' },
        ],
        userConfig: { language: 'en' },
      },
    })
    expect(malformed.status).toBe(400)
    expect(duplicate.status).toBe(400)
  })
})

describe('single recipe', () => {
  it('gives visitors the recipe as JSON without its notes', async () => {
    const created = await createRecipe({ notes: ['secret'] })
    const response = await call(`/api/recipes/${created.id}`)
    expect(response.status).toBe(200)
    const recipe = (await response.json()) as Recipe
    expect(recipe.title).toBe('Pancakes')
    expect(recipe.notes).toEqual([])
  })

  it('gives the editor the notes', async () => {
    const created = await createRecipe({ notes: ['secret'] })
    const recipe = (await (await asEditor(`/api/recipes/${created.id}`)).json()) as Recipe
    expect(recipe.notes).toEqual(['secret'])
  })

  it('serves markdown when the id ends in .md', async () => {
    const created = await createRecipe({ notes: ['secret'] })
    const response = await call(`/api/recipes/${created.id}.md`)
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('text/markdown')
    const text = await response.text()
    expect(text).toContain('# Pancakes')
    expect(text).toContain('- flour')
    expect(text).not.toContain('secret')
  })

  it('serves the same data on the /r/ page link with .md and .json suffixes', async () => {
    const created = await createRecipe({ notes: ['secret'] })
    const markdown = await call(`/r/${created.id}.md`)
    expect(markdown.headers.get('Content-Type')).toContain('text/markdown')
    expect(await markdown.text()).toContain('# Pancakes')
    const json = (await (await call(`/r/${created.id}.json`)).json()) as Recipe
    expect(json.id).toBe(created.id)
    expect(json.notes).toEqual([])
    expect((await call(`/r/nope.json`)).status).toBe(404)
  })

  it('serves readable text without frontmatter or notes on .txt', async () => {
    const created = await createRecipe({
      notes: ['secret'],
      totalTime: '0:30',
      yield: '4 servings',
    })
    for (const path of [`/api/recipes/${created.id}.txt`, `/r/${created.id}.txt`]) {
      const response = await asEditor(path)
      expect(response.headers.get('Content-Type')).toContain('text/plain')
      const text = await response.text()
      expect(text).toContain('# Pancakes\n\n4 servings · 30 mins')
      expect(text).toContain('## Ingredients')
      expect(text).not.toContain('---')
      expect(text).not.toContain('secret')
    }
    expect((await call('/r/nope.txt')).status).toBe(404)
  })

  it('puts the recipe into the page for crawlers that do not run scripts', async () => {
    const created = await createRecipe({ title: 'Soup <b>', notes: ['secret'] })
    const shell =
      '<!doctype html><html><head><title>Konyha</title></head><body><div id="root"></div></body></html>'
    const env = { ...testEnv, ASSETS: { fetch: async () => new Response(shell) } }
    const response = await app.request(`https://knyh.test/r/${created.id}`, {}, env as never)
    const html = await response.text()
    expect(html).toContain('<h1>Soup &lt;b&gt;</h1>')
    expect(html).toContain('<li>flour</li>')
    expect(html).toContain('"@type":"Recipe"')
    expect(html).toContain(`href="https://knyh.test/r/${created.id}.txt"`)
    expect(html).not.toContain('secret')
  })

  it('sets the title and share tags on the recipe page and drops the generic description', async () => {
    const created = await createRecipe({ title: 'Soup <b> &' })
    const shell =
      '<!doctype html><html><head><meta name="description" content="Recipe Manager" /><title>Konyha</title></head><body><div id="root"></div></body></html>'
    const env = {
      ...testEnv,
      ASSETS: {
        fetch: async () =>
          new Response(shell, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      },
    }
    const response = await app.request(`https://knyh.test/r/${created.id}`, {}, env as never)
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toContain('text/html')
    expect(html).toContain('<title>Soup &lt;b&gt; &amp; | Konyha</title>')
    expect(html).toContain('<meta property="og:title" content="Soup &lt;b&gt; &amp; | Konyha" />')
    expect(html).toContain(`<meta property="og:url" content="https://knyh.test/r/${created.id}" />`)
    expect(html).toContain(`https://knyh.test/r/${created.id}/og.png?v=`)
    expect(html).toContain('<meta property="twitter:card" content="summary_large_image" />')
    expect(html).not.toContain('name="description"')
    expect(html.indexOf('og:title')).toBeLessThan(html.indexOf('</head>'))
    expect(html.indexOf('<h1>')).toBeGreaterThan(html.indexOf('<div id="root">'))
  })

  it('keeps replacement patterns in a recipe title literal', async () => {
    const created = await createRecipe({ title: 'Cost: $& more' })
    const shell =
      '<!doctype html><html><head><title>Konyha</title></head><body><div id="root"></div></body></html>'
    const env = { ...testEnv, ASSETS: { fetch: async () => new Response(shell) } }
    const response = await app.request(`https://knyh.test/r/${created.id}`, {}, env as never)
    expect(await response.text()).toContain('<title>Cost: $&amp; more | Konyha</title>')
  })

  it('serves the generic page for an unknown or archived recipe', async () => {
    const archived = await createRecipe({ archived: true })
    const shell =
      '<!doctype html><html><head><title>Konyha</title></head><body><div id="root"></div></body></html>'
    const env = { ...testEnv, ASSETS: { fetch: async () => new Response(shell) } }
    for (const id of ['nope', archived.id]) {
      const response = await app.request(`https://knyh.test/r/${id}`, {}, env as never)
      expect(response.status).toBe(200)
      expect(await response.text()).toBe(shell)
    }
  })

  it('hides archived recipes from visitors but not the editor', async () => {
    const created = await createRecipe({ archived: true })
    expect((await call(`/api/recipes/${created.id}`)).status).toBe(404)
    expect((await call(`/api/recipes/${created.id}.md`)).status).toBe(404)
    expect((await asEditor(`/api/recipes/${created.id}`)).status).toBe(200)
  })

  it('returns 404 for an unknown id', async () => {
    expect((await call('/api/recipes/nope')).status).toBe(404)
  })
})
