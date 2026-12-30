import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import initSqlJs, { type SqlJsStatic } from 'sql.js'
import { migrateSqlJs, openSqlJs } from '@shared/sqljs-db'
import { createLocalBackend, type BackendStorage } from '../local-backend'
import { bundledMigrations } from '../sqljs-migrations'
import { seedSampleRecipe } from '../sample-recipe'

let SQL: SqlJsStatic

beforeAll(async () => {
  SQL = await initSqlJs()
})

afterEach(() => vi.useRealTimers())

/** A storage that keeps the file in memory and counts the saves. */
function memoryStorage(initial?: Uint8Array) {
  let file = initial
  const save = vi.fn(async (bytes: Uint8Array) => {
    file = bytes
  })
  const storage: BackendStorage = { load: async () => file, save }
  return { storage, save, file: () => file }
}

const json = async (response: Response) => response.json()

const createRecipe = (request: (path: string, init?: RequestInit) => Promise<Response>) =>
  request('/api/recipes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify([{ title: 'Pho', ingredients: [], instructions: [] }]),
  })

describe('local backend', () => {
  it('signs the one person in as the admin', async () => {
    const backend = await createLocalBackend(SQL, memoryStorage().storage)
    expect(await json(await backend.request('/api/session'))).toMatchObject({
      editor: true,
      user: { isAdmin: true },
    })
  })

  it('answers with the API errors the server gives', async () => {
    const backend = await createLocalBackend(SQL, memoryStorage().storage)
    const response = await backend.request('/api/recipes/missing')
    expect(response.status).toBe(404)
  })

  it('keeps what was saved for the next visit', async () => {
    const files = memoryStorage()
    const first = await createLocalBackend(SQL, files.storage)
    expect((await createRecipe(first.request)).status).toBe(201)
    await first.flush()

    const second = await createLocalBackend(SQL, memoryStorage(files.file()).storage)
    const recipes = (await json(await second.request('/api/recipes'))) as { title: string }[]
    expect(recipes.map((recipe) => recipe.title)).toEqual(['Pho'])
  })

  it('saves shortly after a change, once for a burst, and not after a read', async () => {
    vi.useFakeTimers()
    const files = memoryStorage()
    const backend = await createLocalBackend(SQL, files.storage)
    // The first request creates the user, which is a write
    await backend.request('/api/session')
    await vi.advanceTimersByTimeAsync(1000)
    const initial = files.save.mock.calls.length

    await backend.request('/api/recipes')
    await vi.advanceTimersByTimeAsync(1000)
    expect(files.save).toHaveBeenCalledTimes(initial)

    await createRecipe(backend.request)
    await createRecipe(backend.request)
    expect(files.save).toHaveBeenCalledTimes(initial)
    await vi.advanceTimersByTimeAsync(1000)
    expect(files.save).toHaveBeenCalledTimes(initial + 1)
  })

  it('brings a database saved by an earlier version up to date', async () => {
    const older = openSqlJs(SQL)
    const names = bundledMigrations.map((migration) => migration.name).sort()
    migrateSqlJs(older, bundledMigrations.slice(0, 1))
    const files = memoryStorage(older.export())

    const backend = await createLocalBackend(SQL, files.storage)
    expect((await createRecipe(backend.request)).status).toBe(201)

    const migrated = openSqlJs(SQL, files.file())
    const recorded = migrated.exec('SELECT name FROM d1_migrations ORDER BY name')[0].values
    expect(recorded.map(([name]) => name)).toEqual(names)
  })
})

describe('seeding', () => {
  it('seeds a new database once, and never one that was saved before', async () => {
    const seed = vi.fn(async () => {})
    const files = memoryStorage()
    await createLocalBackend(SQL, files.storage, { seed })
    expect(seed).toHaveBeenCalledTimes(1)

    await createLocalBackend(SQL, memoryStorage(files.file()).storage, { seed })
    expect(seed).toHaveBeenCalledTimes(1)
  })

  it('saves the seeded data right away', async () => {
    const files = memoryStorage()
    await createLocalBackend(SQL, files.storage, {
      seed: async (request) => void (await createRecipe(request)),
    })
    const reopened = await createLocalBackend(SQL, memoryStorage(files.file()).storage)
    const recipes = (await json(await reopened.request('/api/recipes'))) as unknown[]
    expect(recipes).toHaveLength(1)
  })

  it('still opens when the seed fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const backend = await createLocalBackend(SQL, memoryStorage().storage, {
      seed: async () => {
        throw new Error('no')
      },
    })
    expect((await backend.request('/api/session')).status).toBe(200)
    error.mockRestore()
  })
})

describe('sample recipe', () => {
  it('is one ready recipe with groups, steps, a note and two tags', async () => {
    const backend = await createLocalBackend(SQL, memoryStorage().storage, {
      seed: seedSampleRecipe,
    })
    const recipes = (await json(await backend.request('/api/recipes'))) as {
      title: string
      status: string
      tags: unknown[]
      notes: string[]
      instructions: string[]
      ingredients: { label: string }[]
    }[]
    expect(recipes).toHaveLength(1)
    const [recipe] = recipes
    expect(recipe.status).toBe('ready_private')
    expect(recipe.tags).toHaveLength(2)
    expect(recipe.ingredients.map((group) => group.label)).toEqual(['Soup', 'To serve'])
    expect(recipe.instructions.length).toBeGreaterThan(2)
    expect(recipe.notes).toHaveLength(1)
  })
})
