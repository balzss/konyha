import { Hono, type Context } from 'hono'
import { etag } from 'hono/etag'
import { z, ZodError } from 'zod'
import { isEditor, requireEditor, sameOriginWrites } from './auth'
import type { Env } from './env'
import * as db from './db'
import {
  FEATURE_KEYS,
  KNOWLEDGE_BODY_MAX_LENGTH,
  KNOWLEDGE_KEYWORDS_MAX_LENGTH,
  KNOWLEDGE_TITLE_MAX_LENGTH,
  RECIPE_STATUSES,
  SHOPPING_ITEM_MAX_LENGTH,
} from '../shared/types'
import {
  isValidDatabaseSchema,
  normalizeImportData,
  validateUniqueIds,
} from '../shared/import-validation'
import {
  MAX_GROUP_LABEL_LENGTH,
  MAX_INGREDIENT_GROUPS,
  MAX_INGREDIENT_LENGTH,
  normalizeIngredients,
} from '../shared/ingredients'
import { recipeToMarkdown } from '../shared/recipe-markdown'
import { recipeToText } from '../shared/recipe-text'
import { formatTotalTime } from '../shared/time'
import { getConfig } from './db/config'
import { MESSAGES } from './messages'
import { MAX_TAG_NAME_LENGTH, normalizeTagName } from '../shared/tag-name'

const groupSchema = z.object({
  label: z.string().max(MAX_GROUP_LABEL_LENGTH),
  items: z.array(z.string().max(MAX_INGREDIENT_LENGTH)),
})

const recipeShape = {
  title: z.string().trim().min(1).max(500),
  ingredients: z.array(groupSchema).max(MAX_INGREDIENT_GROUPS).transform(normalizeIngredients),
  instructions: z.array(z.string()),
  // Optional with no default, so a save that leaves it out keeps what is stored
  notes: z.array(z.string()).optional(),
  tags: z.array(z.object({ id: z.string() })),
  totalTime: z.string().nullable().optional(),
  yield: z.string().nullable().optional(),
  archived: z.boolean().optional(),
  status: z.enum(RECIPE_STATUSES).optional(),
}

const recipeSchema = z.object({
  ...recipeShape,
  ingredients: recipeShape.ingredients.default([]),
  instructions: recipeShape.instructions.default([]),
  tags: recipeShape.tags.default([]),
})
// No defaults here: zod fills them in even under partial(), which would wipe whatever a patch leaves out
const recipePatchSchema = z.object(recipeShape).partial()
const bulkPatchSchema = z.object({ ids: z.array(z.string()).min(1), data: recipePatchSchema })
const tagNameSchema = z.object({
  displayName: z
    .string()
    .transform(normalizeTagName)
    .pipe(z.string().min(1).max(MAX_TAG_NAME_LENGTH)),
})
const configSchema = z
  .object({
    name: z.string().max(100),
    language: z.enum(['en', 'hu']),
    features: z.object(Object.fromEntries(FEATURE_KEYS.map((key) => [key, z.boolean()]))).partial(),
  })
  .partial()
const ideaSchema = z.object({
  title: z.string().trim().min(1).max(500),
  notes: z.array(z.string()).default([]),
})
const ideaRestoreSchema = z.object({
  recipeId: z.string(),
  index: z.number().int().min(0),
  idea: z.object({
    id: z.string(),
    title: z.string().trim().min(1).max(500),
    notes: z.array(z.string()),
    createdAt: z.string(),
  }),
})
const ideaOrderSchema = z.object({ ids: z.array(z.string()) })
const knowledgeSchema = z.object({
  title: z.string().trim().min(1).max(KNOWLEDGE_TITLE_MAX_LENGTH),
  keywords: z.string().trim().max(KNOWLEDGE_KEYWORDS_MAX_LENGTH).default(''),
  body: z.string().max(KNOWLEDGE_BODY_MAX_LENGTH).default(''),
})
const shoppingListSchema = z.array(
  z.object({ text: z.string().max(SHOPPING_ITEM_MAX_LENGTH), checked: z.boolean() })
)

export const api = new Hono<{ Bindings: Env }>()

api.use('*', sameOriginWrites)

// Reads that visitors may make. Everything else, including any route added later, needs a valid
// Access token. The handlers for recipes decide for themselves what a visitor sees of them.
const PUBLIC_READS = [
  /^\/api\/session$/,
  /^\/api\/recipes(\/[^/]+)?$/,
  /^\/api\/tags$/,
  /^\/api\/config$/,
]

api.use('*', async (c, next) => {
  const method = c.req.method
  const isRead = method === 'GET' || method === 'HEAD'
  if (isRead && PUBLIC_READS.some((pattern) => pattern.test(c.req.path))) return next()
  return requireEditor(c, next)
})

api.onError((error, c) => {
  if (error instanceof ZodError) {
    const detail = error.issues.map((issue) => [...issue.path, issue.message].join(': ')).join('; ')
    return c.json({ message: `Invalid request (${detail})`, issues: error.issues }, 400)
  }
  if (error instanceof SyntaxError) {
    return c.json({ message: 'Invalid JSON body' }, 400)
  }
  if (error instanceof Error && /FOREIGN KEY/i.test(error.message)) {
    return c.json({ message: 'Unknown tag reference' }, 400)
  }
  if (error instanceof Error && /UNIQUE constraint failed: tags\./i.test(error.message)) {
    return c.json({ message: 'A tag with that name already exists' }, 409)
  }
  console.error(error)
  return c.json({ message: 'Internal Server Error' }, 500)
})

// Public: tells the UI whether to show edit controls.
api.get('/session', async (c) => c.json({ editor: await isEditor(c.env, c.req.raw) }))

// ---------- Recipes ----------

// The ETag is a hash of the body, so a status change or a tag rename (neither touches updated_at)
// still reaches the client. An unchanged list costs a 304 instead of the whole library. Notes
// differ between visitors and the editor, so the cache stays private.
api.get('/recipes', etag(), async (c) => {
  c.header('Cache-Control', 'private, no-cache')
  const archived = c.req.query('archived')
  const wantsArchived = archived === undefined ? undefined : archived === 'true'

  // Archived recipes are private. Visitors only ever get the live ones.
  if (!(await isEditor(c.env, c.req.raw))) {
    if (wantsArchived) return c.json({ message: 'Unauthorized' }, 401)
    // Notes are for the editor only
    const recipes = await db.listRecipes(c.env.DB, false)
    return c.json(recipes.map((recipe) => ({ ...recipe, notes: [] })))
  }

  return c.json(await db.listRecipes(c.env.DB, wantsArchived))
})

// One recipe as JSON, or as markdown when the id ends in .md (frontmatter included, for tools).
// A .txt suffix gives the readable text meant for sharing, in the site language, and a .json
// suffix is accepted too, so the same suffixes work on the shared /r/ page link. Archived recipes
// and notes are private, so visitors get a 404 for archived ones and no notes. The text has none.
export async function serveRecipe(c: Context<{ Bindings: Env }>, param: string) {
  const suffix = /\.(md|txt|json)$/.exec(param)?.[1]
  const id = suffix ? param.slice(0, -(suffix.length + 1)) : param
  const recipe = await db.getRecipe(c.env.DB, id)
  const editor = await isEditor(c.env, c.req.raw)
  if (!recipe || (recipe.archived && !editor)) return c.json({ message: 'Recipe not found' }, 404)

  if (suffix === 'txt') {
    const { language } = await getConfig(c.env.DB)
    const messages = MESSAGES[language === 'hu' ? 'hu' : 'en']
    const time = formatTotalTime(recipe.totalTime, messages.Time)
    const text = recipeToText(recipe, messages.RecipeView, time)
    return c.text(text, 200, { 'Content-Type': 'text/plain; charset=utf-8' })
  }

  const visible = editor ? recipe : { ...recipe, notes: [] }
  if (suffix !== 'md') return c.json(visible)
  return c.text(recipeToMarkdown(visible), 200, { 'Content-Type': 'text/markdown; charset=utf-8' })
}

api.get('/recipes/:id', (c) => serveRecipe(c, c.req.param('id')))

api.post('/recipes', async (c) => {
  const body = await c.req.json()
  if (!Array.isArray(body) || body.length === 0) {
    return c.json({ message: 'Request body must be a non-empty array of recipes.' }, 400)
  }
  const recipes = z.array(recipeSchema).parse(body)
  return c.json(await db.createRecipes(c.env.DB, recipes), 201)
})

api.patch('/recipes', async (c) => {
  const { ids, data } = bulkPatchSchema.parse(await c.req.json())
  const updated = []
  for (const id of ids) {
    const recipe = await db.updateRecipe(c.env.DB, id, data)
    if (recipe) updated.push(recipe)
  }
  return c.json(updated)
})

api.put('/recipes/:id', async (c) => {
  const data = recipeSchema.parse(await c.req.json())
  const recipe = await db.updateRecipe(c.env.DB, c.req.param('id'), data)
  return recipe ? c.json(recipe) : c.json({ message: 'Recipe not found' }, 404)
})

api.delete('/recipes/:id', async (c) => {
  const deleted = await db.deleteRecipe(c.env.DB, c.req.param('id'))
  return deleted
    ? c.json({ message: 'Recipe deleted successfully' })
    : c.json({ message: 'Recipe not found' }, 404)
})

// ---------- Tags ----------

api.get('/tags', async (c) => c.json(await db.listTags(c.env.DB)))

api.post('/tags', async (c) => {
  const { displayName } = tagNameSchema.parse(await c.req.json())
  if (await db.tagNameTaken(c.env.DB, displayName)) {
    return c.json({ message: `Tag '${displayName}' already exists.` }, 409)
  }
  return c.json(await db.createTag(c.env.DB, displayName), 201)
})

api.patch('/tags/:id', async (c) => {
  const id = c.req.param('id')
  const { displayName } = tagNameSchema.parse(await c.req.json())
  if (await db.tagNameTaken(c.env.DB, displayName, id)) {
    return c.json({ message: 'Tag name already exists' }, 409)
  }
  const tag = await db.renameTag(c.env.DB, id, displayName)
  return tag ? c.json(tag) : c.json({ message: 'Tag not found' }, 404)
})

api.delete('/tags/:id', async (c) => {
  const deleted = await db.deleteTag(c.env.DB, c.req.param('id'))
  return deleted ? c.json({ message: 'Tag deleted' }) : c.json({ message: 'Tag not found' }, 404)
})

// ---------- Config ----------

api.get('/config', async (c) => c.json(await db.getConfig(c.env.DB)))

api.patch('/config', async (c) => {
  const updates = configSchema.parse(await c.req.json())
  return c.json(await db.updateConfig(c.env.DB, updates))
})

// ---------- Shopping list (editor only) ----------

api.get('/shopping-list', async (c) => c.json(await db.getShoppingList(c.env.DB)))

api.put('/shopping-list', async (c) => {
  const items = shoppingListSchema.parse(await c.req.json())
  await db.replaceShoppingList(c.env.DB, items)
  return c.json({ message: 'Shopping list updated successfully' })
})

// ---------- Ideas (editor only) ----------

api.get('/ideas', async (c) => c.json(await db.listIdeas(c.env.DB)))

api.post('/ideas', async (c) => {
  const input = ideaSchema.parse(await c.req.json())
  return c.json(await db.createIdea(c.env.DB, input), 201)
})

// Registered before '/ideas/:id' so 'order' is not read as an id.
api.put('/ideas/order', async (c) => {
  const { ids } = ideaOrderSchema.parse(await c.req.json())
  return c.json(await db.reorderIdeas(c.env.DB, ids))
})

api.put('/ideas/:id', async (c) => {
  const input = ideaSchema.parse(await c.req.json())
  const idea = await db.updateIdea(c.env.DB, c.req.param('id'), input)
  return idea ? c.json(idea) : c.json({ message: 'Idea not found' }, 404)
})

api.delete('/ideas/:id', async (c) => {
  const deleted = await db.deleteIdea(c.env.DB, c.req.param('id'))
  return deleted
    ? c.json({ message: 'Idea deleted successfully' })
    : c.json({ message: 'Idea not found' }, 404)
})

api.post('/ideas/:id/develop', async (c) => {
  const recipe = await db.developIdea(c.env.DB, c.req.param('id'))
  return recipe ? c.json(recipe, 201) : c.json({ message: 'Idea not found' }, 404)
})

// Undoes 'develop': removes the recipe and puts the idea back in its place.
api.post('/ideas/restore', async (c) => {
  const { recipeId, idea, index } = ideaRestoreSchema.parse(await c.req.json())
  const result = await db.undevelopIdea(c.env.DB, recipeId, idea, index)
  return result === 'restored'
    ? c.json(await db.listIdeas(c.env.DB))
    : c.json({ message: 'The recipe was edited, so it was kept' }, 409)
})

// ---------- Knowledge base (editor only) ----------

api.get('/knowledge', async (c) => c.json(await db.listEntries(c.env.DB)))

api.get('/knowledge/:id', async (c) => {
  const entry = await db.getEntry(c.env.DB, c.req.param('id'))
  return entry ? c.json(entry) : c.json({ message: 'Entry not found' }, 404)
})

api.post('/knowledge', async (c) => {
  const input = knowledgeSchema.parse(await c.req.json())
  return c.json(await db.createEntry(c.env.DB, input), 201)
})

api.put('/knowledge/:id', async (c) => {
  const input = knowledgeSchema.parse(await c.req.json())
  const entry = await db.updateEntry(c.env.DB, c.req.param('id'), input)
  return entry ? c.json(entry) : c.json({ message: 'Entry not found' }, 404)
})

api.delete('/knowledge/:id', async (c) => {
  const deleted = await db.deleteEntry(c.env.DB, c.req.param('id'))
  return deleted
    ? c.json({ message: 'Entry deleted successfully' })
    : c.json({ message: 'Entry not found' }, 404)
})

// ---------- Import / export (editor only) ----------

api.get('/export', async (c) => c.json(await db.exportAll(c.env.DB)))

api.post('/import', async (c) => {
  const body = await c.req.json()
  if (!isValidDatabaseSchema(body)) {
    return c.json({ message: 'Invalid data format - please check your JSON structure' }, 400)
  }
  const data = normalizeImportData(body)
  const uniqueCheck = validateUniqueIds(data)
  if (!uniqueCheck.valid) return c.json({ message: uniqueCheck.error }, 400)

  await db.importAll(c.env.DB, data)
  return c.json({
    message: 'Import successful',
    imported: {
      recipes: data.recipes.length,
      tags: data.tags.length,
      ideas: data.ideas.length,
      knowledge: data.knowledge.length,
    },
  })
})
