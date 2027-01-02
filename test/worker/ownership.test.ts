import { beforeEach, describe, expect, it } from 'vitest'
import app from '../../worker'
import { asUser, call, resetData, testEnv } from './helpers'

// The workerd project keeps one database for the whole file
beforeEach(resetData)

const ADMIN = 'owner@example.com'
const BOB = 'bob@example.com'
const CARA = 'cara@example.com'

type Recipe = { id: string; title: string; status: string; ownerId: string | null; notes: string[] }
type Me = { id: string; handle: string; isAdmin: boolean; identity: string }
type Tag = { id: string; displayName: string; recipeCount?: number }

const body = (overrides: Record<string, unknown> = {}) => ({
  title: 'Pancakes',
  ingredients: [{ label: '', items: ['flour'] }],
  instructions: ['mix'],
  notes: ['private tip'],
  ...overrides,
})

async function json<T>(response: Response | Promise<Response>): Promise<T> {
  return (await response).json() as Promise<T>
}

const me = (email: string) => json<Me>(asUser(email, '/api/me'))

async function createRecipe(email: string, overrides: Record<string, unknown> = {}) {
  const response = await asUser(email, '/api/recipes', {
    method: 'POST',
    json: [body(overrides)],
  })
  expect(response.status).toBe(201)
  return ((await response.json()) as Recipe[])[0]
}

async function createTag(email: string, displayName: string) {
  const response = await asUser(email, '/api/tags', { method: 'POST', json: { displayName } })
  expect(response.status).toBe(201)
  return (await response.json()) as Tag
}

const titles = async (response: Response | Promise<Response>) =>
  ((await json<Recipe[]>(response)) ?? []).map((recipe) => recipe.title).sort()

describe('users', () => {
  it('creates a user on first sign-in, with a random handle', async () => {
    const first = await me(BOB)
    expect(first.identity).toBe(BOB)
    expect(first.handle).toMatch(/^[a-z0-9]{10}$/)
    expect(first.isAdmin).toBe(false)
    expect((await me(BOB)).id).toBe(first.id)
    expect((await me(CARA)).handle).not.toBe(first.handle)
  })

  it('matches the email to the admin without regard to case', async () => {
    const admin = await me('Owner@Example.com')
    expect(admin.identity).toBe(ADMIN)
    expect(admin.isAdmin).toBe(true)
  })

  it('reports no user to a visitor', async () => {
    expect(await json(call('/api/me'))).toBeNull()
  })

  it('lists users for the admin only', async () => {
    await me(BOB)
    expect((await call('/api/admin/users')).status).toBe(401)
    expect((await asUser(BOB, '/api/admin/users')).status).toBe(403)
    const users = await json<Me[]>(asUser(ADMIN, '/api/admin/users'))
    expect(users.map((user) => user.identity).sort()).toEqual([BOB, ADMIN])
  })
})

describe('handles', () => {
  it('changes the handle, and lowercases it', async () => {
    const response = await asUser(BOB, '/api/me', {
      method: 'PATCH',
      json: { handle: 'Bob-Cooks' },
    })
    expect(response.status).toBe(200)
    expect((await response.json()) as Me).toMatchObject({ handle: 'bob-cooks' })
    const page = await call('/api/users/bob-cooks')
    expect(await page.json()).toEqual({
      handle: 'bob-cooks',
      displayName: null,
      acceptsContributions: false,
    })
  })

  it('refuses a handle that is taken, malformed or reserved', async () => {
    await asUser(BOB, '/api/me', { method: 'PATCH', json: { handle: 'bob-cooks' } })
    const patch = async (handle: string) =>
      (await asUser(CARA, '/api/me', { method: 'PATCH', json: { handle } })).status
    expect(await patch('bob-cooks')).toBe(409)
    expect(await patch('ab')).toBe(400)
    expect(await patch('has space')).toBe(400)
    expect(await patch('x'.repeat(31))).toBe(400)
    for (const reserved of ['api', 'login', 'settings', 'admin']) {
      expect(await patch(reserved.padEnd(3, '-'))).toBe(400)
    }
  })

  it('keeps a recipe link working when the handle changes, and drops the old handle page', async () => {
    const before = await me(BOB)
    const recipe = await createRecipe(BOB, { status: 'ready_public' })
    await asUser(BOB, '/api/me', { method: 'PATCH', json: { handle: 'bob-cooks' } })
    expect((await call(`/api/recipes/${recipe.id}`)).status).toBe(200)
    expect((await call(`/api/users/${before.handle}`)).status).toBe(404)
  })

  it('sets a display name and clears it with an empty one', async () => {
    const named = await asUser(BOB, '/api/me', { method: 'PATCH', json: { displayName: ' Bob ' } })
    expect(((await named.json()) as { displayName: string }).displayName).toBe('Bob')
    const cleared = await asUser(BOB, '/api/me', { method: 'PATCH', json: { displayName: '' } })
    expect(((await cleared.json()) as { displayName: null }).displayName).toBeNull()
  })
})

describe('isolation', () => {
  it("hides another user's private recipes, and the admin gets no extra access", async () => {
    const secret = await createRecipe(BOB, { title: 'Secret', status: 'ready_private' })
    const draft = await createRecipe(BOB, { title: 'Draft' })
    for (const viewer of [CARA, ADMIN]) {
      for (const recipe of [secret, draft]) {
        expect((await asUser(viewer, `/api/recipes/${recipe.id}`)).status).toBe(404)
        expect((await asUser(viewer, `/api/recipes/${recipe.id}.md`)).status).toBe(404)
        expect((await asUser(viewer, `/r/${recipe.id}.json`)).status).toBe(404)
      }
    }
    expect((await call(`/api/recipes/${secret.id}`)).status).toBe(404)
    expect((await asUser(BOB, `/api/recipes/${secret.id}`)).status).toBe(200)
  })

  it("does not let a user edit or delete another user's recipe, even a public one", async () => {
    const pub = await createRecipe(BOB, { title: 'Public', status: 'ready_public' })
    const put = await asUser(CARA, `/api/recipes/${pub.id}`, { method: 'PUT', json: body() })
    expect(put.status).toBe(404)
    const patch = await asUser(CARA, '/api/recipes', {
      method: 'PATCH',
      json: { ids: [pub.id], data: { title: 'Hijacked', status: 'development' } },
    })
    expect(await patch.json()).toEqual([])
    expect((await asUser(CARA, `/api/recipes/${pub.id}`, { method: 'DELETE' })).status).toBe(404)
    expect(((await json<Recipe>(call(`/api/recipes/${pub.id}`))) as Recipe).title).toBe('Public')
  })

  it('shows anyone a public recipe, without its notes', async () => {
    const pub = await createRecipe(BOB, { status: 'ready_public' })
    for (const response of [
      call(`/api/recipes/${pub.id}`),
      asUser(CARA, `/api/recipes/${pub.id}`),
    ]) {
      const recipe = await json<Recipe>(response)
      expect(recipe.notes).toEqual([])
    }
    expect((await json<Recipe>(asUser(BOB, `/api/recipes/${pub.id}`))).notes).toEqual([
      'private tip',
    ])
  })

  it("keeps tags apart: they can't be renamed, deleted or put on another user's recipe", async () => {
    const tag = await createTag(BOB, 'soup')
    expect(
      (await asUser(CARA, `/api/tags/${tag.id}`, { method: 'PATCH', json: { displayName: 'x' } }))
        .status
    ).toBe(404)
    expect((await asUser(CARA, `/api/tags/${tag.id}`, { method: 'DELETE' })).status).toBe(404)
    const attach = await asUser(CARA, '/api/recipes', {
      method: 'POST',
      json: [body({ tags: [{ id: tag.id }] })],
    })
    expect(attach.status).toBe(400)
    expect(await json<Tag[]>(asUser(CARA, '/api/tags'))).toEqual([])
  })

  it('allows the same tag name for two users and counts them apart', async () => {
    const bobTag = await createTag(BOB, 'soup')
    const caraTag = await createTag(CARA, 'Soup')
    expect(bobTag.id).not.toBe(caraTag.id)
    await createRecipe(BOB, { status: 'ready_public', tags: [{ id: bobTag.id }] })
    await createRecipe(BOB, { status: 'ready_private', tags: [{ id: bobTag.id }] })
    await createRecipe(BOB, { status: 'development', tags: [{ id: bobTag.id }] })
    const bobTags = await json<Tag[]>(asUser(BOB, '/api/tags'))
    expect(bobTags).toEqual([{ ...bobTag, recipeCount: 3 }])
    const caraTags = await json<Tag[]>(asUser(CARA, '/api/tags'))
    expect(caraTags).toEqual([{ ...caraTag, recipeCount: 0 }])
    expect(
      (await asUser(BOB, '/api/tags', { method: 'POST', json: { displayName: 'SOUP' } })).status
    ).toBe(409)
  })

  it('keeps ideas, knowledge and the shopping list apart', async () => {
    const idea = await json<{ id: string }>(
      asUser(BOB, '/api/ideas', { method: 'POST', json: { title: 'Ramen' } })
    )
    const entry = await json<{ id: string }>(
      asUser(BOB, '/api/knowledge', { method: 'POST', json: { title: 'Salt', body: 'x' } })
    )
    await asUser(BOB, '/api/shopping-list', {
      method: 'PUT',
      json: [{ text: 'milk', checked: false }],
    })

    expect(await json(asUser(CARA, '/api/ideas'))).toEqual([])
    expect(await json(asUser(CARA, '/api/knowledge'))).toEqual([])
    expect(await json(asUser(CARA, '/api/shopping-list'))).toEqual([])

    const edit = { method: 'PUT', json: { title: 'Mine now' } }
    expect((await asUser(CARA, `/api/ideas/${idea.id}`, edit)).status).toBe(404)
    expect((await asUser(CARA, `/api/ideas/${idea.id}`, { method: 'DELETE' })).status).toBe(404)
    expect((await asUser(CARA, `/api/ideas/${idea.id}/develop`, { method: 'POST' })).status).toBe(
      404
    )
    expect((await asUser(CARA, `/api/knowledge/${entry.id}`)).status).toBe(404)
    expect((await asUser(CARA, `/api/knowledge/${entry.id}`, edit)).status).toBe(404)
    expect((await asUser(CARA, `/api/knowledge/${entry.id}`, { method: 'DELETE' })).status).toBe(
      404
    )

    // Cara can't rank Bob's entry: her order call changes nothing for him and shows her nothing
    const second = await json<{ id: string }>(
      asUser(BOB, '/api/knowledge', { method: 'POST', json: { title: 'Pepper', body: 'x' } })
    )
    expect(
      await json(asUser(CARA, '/api/knowledge/order', { method: 'PUT', json: { ids: [entry.id] } }))
    ).toEqual([])
    expect((await json<{ id: string }[]>(asUser(BOB, '/api/knowledge'))).map((e) => e.id)).toEqual([
      second.id,
      entry.id,
    ])

    // Cara saving her own list leaves Bob's alone
    await asUser(CARA, '/api/shopping-list', {
      method: 'PUT',
      json: [{ text: 'eggs', checked: true }],
    })
    expect(await json(asUser(BOB, '/api/shopping-list'))).toEqual([
      { text: 'milk', checked: false },
    ])
    expect(await json(asUser(BOB, '/api/ideas'))).toHaveLength(1)
  })

  it("exports only the user's own data, and an import replaces only theirs", async () => {
    const tag = await createTag(BOB, 'soup')
    await createRecipe(BOB, { title: 'Bobs', tags: [{ id: tag.id }] })
    await createRecipe(CARA, { title: 'Caras' })

    const exported = await json<{ recipes: { title: string }[]; tags: Tag[] }>(
      asUser(BOB, '/api/export')
    )
    expect(exported.recipes.map((recipe) => recipe.title)).toEqual(['Bobs'])
    expect(exported.tags).toHaveLength(1)

    const imported = await asUser(CARA, '/api/import', {
      method: 'POST',
      json: {
        recipes: [
          {
            id: 'imp00001',
            title: 'Imported',
            ingredients: [],
            instructions: [],
            tags: [],
            status: 'ready',
          },
        ],
        tags: [],
        userConfig: { language: 'hu', features: {} },
      },
    })
    expect(imported.status).toBe(200)
    expect(await titles(asUser(CARA, '/api/recipes'))).toEqual(['Imported'])
    expect(await titles(asUser(BOB, '/api/recipes'))).toEqual(['Bobs'])
    const [imp] = await json<Recipe[]>(asUser(CARA, '/api/recipes'))
    expect(imp).toMatchObject({ status: 'ready_public' })
  })
})

describe('contributions', () => {
  it("keeps one user's inbox, count, publish and delete from another", async () => {
    const bob = await me(BOB)
    await asUser(BOB, '/api/config', {
      method: 'PATCH',
      json: { features: { contributions: true } },
    })
    const sent = await call(`/api/users/${bob.handle}/contributions`, {
      method: 'POST',
      json: { guestName: 'Anna', title: 'Soup', ingredients: [], instructions: ['boil'] },
      headers: { 'CF-Connecting-IP': '203.0.113.1' },
    })
    const { id } = await json<{ id: string }>(sent)

    expect(await json<unknown[]>(asUser(CARA, '/api/contributions'))).toEqual([])
    expect(await json<{ count: number }>(asUser(CARA, '/api/contributions/count'))).toEqual({
      count: 0,
    })
    const publish = await asUser(CARA, `/api/contributions/${id}/publish`, {
      method: 'POST',
      json: { status: 'ready_public' },
    })
    expect(publish.status).toBe(404)
    expect((await asUser(CARA, `/api/contributions/${id}`, { method: 'DELETE' })).status).toBe(404)
    expect(await json<unknown[]>(asUser(BOB, '/api/contributions'))).toHaveLength(1)
  })
})

describe('visibility', () => {
  it('shows visitors and other users only public recipes, in lists, tags and search of the page owner', async () => {
    const tag = await createTag(BOB, 'secret-tag')
    const onlyPrivate = await createTag(BOB, 'private-only')
    await createRecipe(BOB, { title: 'Public', status: 'ready_public', tags: [{ id: tag.id }] })
    await createRecipe(BOB, {
      title: 'Hidden',
      status: 'ready_private',
      tags: [{ id: onlyPrivate.id }],
    })
    await createRecipe(BOB, { title: 'Draft', status: 'development', tags: [{ id: tag.id }] })
    const { handle } = await me(BOB)

    for (const request of [
      call(`/api/recipes?owner=${handle}`),
      asUser(CARA, `/api/recipes?owner=${handle}`),
    ]) {
      expect(await titles(request)).toEqual(['Public'])
    }
    expect(await titles(asUser(BOB, '/api/recipes'))).toEqual(['Draft', 'Hidden', 'Public'])

    const visitorTags = await json<Tag[]>(call(`/api/tags?owner=${handle}`))
    expect(visitorTags).toEqual([{ ...tag, recipeCount: 1 }])
    const bobTags = await json<Tag[]>(asUser(BOB, '/api/tags'))
    expect(bobTags.map((t) => t.displayName).sort()).toEqual(['private-only', 'secret-tag'])
  })

  it('keeps archived recipes private to their owner', async () => {
    await createRecipe(BOB, { title: 'Old', status: 'ready_public', archived: true })
    const { handle } = await me(BOB)
    expect(await titles(call(`/api/recipes?owner=${handle}`))).toEqual([])
    expect((await call('/api/recipes?archived=true')).status).toBe(401)
    expect(await titles(asUser(CARA, '/api/recipes?archived=true'))).toEqual([])
    expect(await titles(asUser(BOB, '/api/recipes?archived=true'))).toEqual(['Old'])
  })

  it('keeps private recipes out of the link preview page, the share card and the share formats', async () => {
    const shell =
      '<!doctype html><html><head><title>Konyha</title></head><body><div id="root"></div></body></html>'
    const env = { ...testEnv, ASSETS: { fetch: async () => new Response(shell) } } as never
    const draft = await createRecipe(BOB, { title: 'Draft Soup' })
    const pub = await createRecipe(BOB, { title: 'Public Soup', status: 'ready_public' })

    const draftPage = await (await app.request(`https://knyh.test/r/${draft.id}`, {}, env)).text()
    expect(draftPage).not.toContain('Draft Soup')
    expect((await app.request(`https://knyh.test/r/${draft.id}/og.png`, {}, env)).status).toBe(404)
    expect((await call(`/r/${draft.id}.txt`)).status).toBe(404)

    const pubPage = await (await app.request(`https://knyh.test/r/${pub.id}`, {}, env)).text()
    expect(pubPage).toContain('Public Soup')
  })

  it('shows the owner their own private recipe in the share formats', async () => {
    const draft = await createRecipe(BOB, { title: 'Draft Soup' })
    expect((await asUser(BOB, `/r/${draft.id}.md`)).status).toBe(200)
    expect((await asUser(BOB, `/api/recipes/${draft.id}.txt`)).status).toBe(200)
  })

  it('resolves the owner of a visitor request: the only user, else nobody, else the named user', async () => {
    expect(await json(call('/api/recipes'))).toEqual([])
    await createRecipe(BOB, { title: 'Bobs', status: 'ready_public' })
    expect(await titles(call('/api/recipes'))).toEqual(['Bobs'])

    await createRecipe(CARA, { title: 'Caras', status: 'ready_public' })
    expect(await json(call('/api/recipes'))).toEqual([])
    expect(await json(call('/api/tags'))).toEqual([])
    const { handle } = await me(CARA)
    expect(await titles(call(`/api/recipes?owner=${handle}`))).toEqual(['Caras'])
    expect((await call('/api/recipes?owner=nobody-here')).status).toBe(404)
  })
})

describe('admin and language', () => {
  it('keeps the feature switches per user, and gives a visitor the defaults', async () => {
    const patch = (email: string, json: unknown) =>
      asUser(email, '/api/config', { method: 'PATCH', json })
    const features = async (email: string) =>
      (await json<{ features: Record<string, boolean> }>(asUser(email, '/api/config'))).features
    expect((await patch(BOB, { features: { ideas: false, knowledge: false } })).status).toBe(200)
    expect((await patch(BOB, { features: { archive: true } })).status).toBe(200)

    expect(await features(BOB)).toMatchObject({ ideas: false, knowledge: false, archive: true })
    expect(await features(CARA)).toMatchObject({ ideas: true, knowledge: true, archive: false })
    expect(await features(ADMIN)).toMatchObject({ ideas: true, archive: false })
    expect(
      (await json<{ features: Record<string, boolean> }>(call('/api/config'))).features
    ).toMatchObject({ ideas: true, knowledge: true })
  })

  it('keeps the bottom bar per user, and gives a visitor the default', async () => {
    const bar = async (email: string) =>
      (await json<{ bottomNav: string[] }>(asUser(email, '/api/config'))).bottomNav
    const set = await asUser(BOB, '/api/config', {
      method: 'PATCH',
      json: { bottomNav: ['knowledge'] },
    })
    expect(set.status).toBe(200)

    expect(await bar(BOB)).toEqual(['knowledge'])
    expect(await bar(CARA)).toEqual(['shoppingList', 'ideas'])
    expect((await json<{ bottomNav: string[] }>(call('/api/config'))).bottomNav).toEqual([
      'shoppingList',
      'ideas',
    ])
  })

  it('keeps language per user', async () => {
    await me(ADMIN)
    const set = await asUser(BOB, '/api/config', { method: 'PATCH', json: { language: 'hu' } })
    expect(((await set.json()) as { language: string }).language).toBe('hu')
    expect((await json<{ language: string }>(asUser(BOB, '/api/config'))).language).toBe('hu')
    expect((await json<{ language: string }>(asUser(ADMIN, '/api/config'))).language).toBe('en')
  })
})

describe('backfill', () => {
  const seedOwnerless = async () => {
    const now = new Date().toISOString()
    await testEnv.DB.batch([
      testEnv.DB.prepare("INSERT INTO tags (id, display_name) VALUES ('t0000001', 'old')"),
      testEnv.DB.prepare(
        `INSERT INTO recipes (id, title, ingredients, instructions, status, created_at, updated_at)
         VALUES ('r0000001', 'Old public', '[]', '[]', 'ready_public', ?, ?),
                ('r0000002', 'Old draft', '[]', '[]', 'development', ?, ?)`
      ).bind(now, now, now, now),
      testEnv.DB.prepare("INSERT INTO shopping_list (position, text) VALUES (0, 'salt')"),
      testEnv.DB.prepare(
        "INSERT INTO ideas (id, position, title, created_at) VALUES ('i0000001', 0, 'Idea', ?)"
      ).bind(now),
      testEnv.DB.prepare("INSERT INTO config (key, value) VALUES ('language', 'hu')"),
    ])
  }

  it('leaves ownerless public recipes readable by id, and drafts to no one, until the admin signs in', async () => {
    await seedOwnerless()
    expect((await call('/api/recipes/r0000001')).status).toBe(200)
    expect((await call('/api/recipes/r0000002')).status).toBe(404)
    expect((await asUser(BOB, '/api/recipes/r0000002')).status).toBe(404)
    // A second user signing in first claims nothing
    expect(await titles(asUser(BOB, '/api/recipes'))).toEqual([])
    expect(await json(asUser(BOB, '/api/tags'))).toEqual([])
  })

  it('hands the admin every ownerless row, and their language, on first sign-in', async () => {
    await seedOwnerless()
    await me(BOB)
    const admin = await me(ADMIN)
    expect(await titles(asUser(ADMIN, '/api/recipes'))).toEqual(['Old draft', 'Old public'])
    expect((await json<Tag[]>(asUser(ADMIN, '/api/tags'))).map((t) => t.displayName)).toEqual([
      'old',
    ])
    expect(await json(asUser(ADMIN, '/api/shopping-list'))).toEqual([
      { text: 'salt', checked: false },
    ])
    expect(await json<unknown[]>(asUser(ADMIN, '/api/ideas'))).toHaveLength(1)
    expect((await json<{ language: string }>(asUser(ADMIN, '/api/config'))).language).toBe('hu')
    expect((await json<Recipe>(asUser(ADMIN, '/api/recipes/r0000001'))).ownerId).toBe(admin.id)
    // Bob still has nothing, and the claim doesn't run again for a later recipe of his own
    expect(await titles(asUser(BOB, '/api/recipes'))).toEqual([])
  })
})

describe('what the frontend needs to name an owner', () => {
  it('puts the owner on a single recipe but not in lists', async () => {
    await asUser(BOB, '/api/me', {
      method: 'PATCH',
      json: { handle: 'bob-cooks', displayName: 'Bob' },
    })
    const recipe = await createRecipe(BOB, { status: 'ready_public' })
    const single = await json<Recipe & { owner: unknown }>(call(`/api/recipes/${recipe.id}`))
    expect(single.owner).toEqual({ handle: 'bob-cooks', displayName: 'Bob' })
    const [listed] = await json<(Recipe & { owner?: unknown })[]>(call('/api/recipes'))
    expect(listed.owner).toBeUndefined()
    expect(listed.ownerId).toBe(single.ownerId)
  })

  it('tells a visitor of a one-user site whose page to open, and nobody else', async () => {
    const session = () => json<{ soleUser: unknown }>(call('/api/session'))
    expect((await session()).soleUser).toBeNull()
    const bob = await me(BOB)
    expect((await session()).soleUser).toEqual({ handle: bob.handle, displayName: null })
    await me(CARA)
    expect((await session()).soleUser).toBeNull()
    expect((await json<{ soleUser: unknown }>(asUser(BOB, '/api/session'))).soleUser).toBeNull()
  })
})

describe('removing users', () => {
  const remove = (email: string, id: string) =>
    asUser(email, `/api/admin/users/${id}`, { method: 'DELETE' })

  async function fillAccount(email: string) {
    await createRecipe(email, { title: `${email} stew` })
    await createTag(email, 'Soup')
    await asUser(email, '/api/ideas', { method: 'POST', json: { title: 'Ramen' } })
    await asUser(email, '/api/knowledge', { method: 'POST', json: { title: 'Salt', body: 'x' } })
    await asUser(email, '/api/shopping-list', {
      method: 'PUT',
      json: [{ text: 'milk', checked: false }],
    })
  }

  it('is for the admin only, and names the user it removes', async () => {
    const bob = await me(BOB)
    expect((await call(`/api/admin/users/${bob.id}`, { method: 'DELETE' })).status).toBe(401)
    expect((await remove(CARA, bob.id)).status).toBe(403)
    expect((await remove(ADMIN, 'missing')).status).toBe(404)
    expect((await me(BOB)).id).toBe(bob.id)
  })

  it("won't remove the admin", async () => {
    const admin = await me(ADMIN)
    expect((await remove(ADMIN, admin.id)).status).toBe(400)
    expect((await me(ADMIN)).id).toBe(admin.id)
  })

  it("deletes the user and everything they own, and leaves other users' data", async () => {
    await fillAccount(BOB)
    await fillAccount(CARA)
    const bob = await me(BOB)

    expect((await remove(ADMIN, bob.id)).status).toBe(200)

    expect((await call(`/api/users/${bob.handle}`)).status).toBe(404)
    const users = await json<Me[]>(asUser(ADMIN, '/api/admin/users'))
    expect(users.map((user) => user.identity).sort()).toEqual([CARA, ADMIN])
    expect(await titles(asUser(CARA, '/api/recipes'))).toEqual([`${CARA} stew`])
    expect(await json<Tag[]>(asUser(CARA, '/api/tags'))).toHaveLength(1)
    expect(await json<unknown[]>(asUser(CARA, '/api/ideas'))).toHaveLength(1)
    expect(await json<unknown[]>(asUser(CARA, '/api/knowledge'))).toHaveLength(1)
    expect(await json<unknown[]>(asUser(CARA, '/api/shopping-list'))).toHaveLength(1)
  })

  it('leaves no row behind in any table with an owner column', async () => {
    await fillAccount(BOB)
    const bob = await me(BOB)
    await remove(ADMIN, bob.id)

    const { results: tables } = await testEnv.DB.prepare(
      `SELECT m.name AS name FROM sqlite_master m, pragma_table_info(m.name) p
       WHERE m.type = 'table' AND p.name = 'owner_id'`
    ).all<{ name: string }>()
    expect(tables.length).toBeGreaterThan(0)
    for (const { name } of tables) {
      const row = await testEnv.DB.prepare(`SELECT COUNT(*) AS n FROM ${name} WHERE owner_id = ?`)
        .bind(bob.id)
        .first<{ n: number }>()
      expect(row?.n, name).toBe(0)
    }
  })
})
