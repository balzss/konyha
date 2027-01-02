import { Hono, type Context } from 'hono'
import { etag } from 'hono/etag'
import { z, ZodError } from 'zod'
import {
  getUser,
  isAdmin,
  readCookie,
  requireAdmin,
  requireUser,
  sameOriginWrites,
  SESSION_COOKIE,
  toMe,
  type AppEnv,
} from './auth'
import { adminLinkRoutes, authRoutes, setSessionCookie, tooMany } from './auth-routes'
import { isCaptchaConfigured, verifyTurnstile } from './captcha'
import { clientIp } from './client-ip'
import type { Env } from './env'
import * as db from './db'
import {
  CONTRIBUTION_LIMITS,
  BOTTOM_NAV_KEYS,
  BOTTOM_NAV_MAX,
  FEATURE_KEYS,
  KNOWLEDGE_BODY_MAX_LENGTH,
  KNOWLEDGE_KEYWORDS_MAX_LENGTH,
  KNOWLEDGE_SUMMARY_MAX_LENGTH,
  KNOWLEDGE_TITLE_MAX_LENGTH,
  RECIPE_STATUSES,
  SHOPPING_ITEM_MAX_LENGTH,
  type User,
  type UserConfig,
} from '../shared/types'
import { isValidHandle } from '../shared/handle'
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
import { MESSAGES } from './messages'
import { MAX_TAG_NAME_LENGTH, normalizeTagName } from '../shared/tag-name'

const groupSchema = z.object({
  label: z.string().max(MAX_GROUP_LABEL_LENGTH),
  items: z.array(z.string().max(MAX_INGREDIENT_LENGTH)),
})

const contributionGroupSchema = z.object({
  label: z.string().max(MAX_GROUP_LABEL_LENGTH),
  items: z.array(z.string().max(MAX_INGREDIENT_LENGTH)).max(CONTRIBUTION_LIMITS.itemsPerGroup),
})
const lines = (max: number, count: number) =>
  z
    .array(z.string().trim().max(max))
    .max(count)
    .transform((entries) => entries.filter(Boolean))
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((text) => text || null)
// What a guest sends. `website` is the honeypot: people never see the field, so only a bot fills it.
const contributionSchema = z.object({
  guestName: z.string().trim().min(1).max(CONTRIBUTION_LIMITS.nameLength),
  title: z.string().trim().min(1).max(CONTRIBUTION_LIMITS.titleLength),
  ingredients: z
    .array(contributionGroupSchema)
    .max(MAX_INGREDIENT_GROUPS)
    .transform(normalizeIngredients),
  instructions: lines(CONTRIBUTION_LIMITS.stepLength, CONTRIBUTION_LIMITS.steps),
  notes: lines(CONTRIBUTION_LIMITS.noteLength, CONTRIBUTION_LIMITS.notes).default([]),
  totalTime: optionalText(CONTRIBUTION_LIMITS.timeLength),
  yield: optionalText(CONTRIBUTION_LIMITS.yieldLength),
  allowPublic: z.boolean().default(false),
  website: z.string().optional(),
  captchaToken: z.string().max(4096).optional(),
})
const publishSchema = z.object({ status: z.enum(RECIPE_STATUSES) })

const recipeShape = {
  title: z.string().trim().min(1).max(500),
  ingredients: z.array(groupSchema).max(MAX_INGREDIENT_GROUPS).transform(normalizeIngredients),
  instructions: z.array(z.string()),
  // Optional with no default, so a save that leaves it out keeps what is stored
  notes: z.array(z.string()).optional(),
  tags: z.array(z.object({ id: z.string() })),
  totalTime: z.string().nullable().optional(),
  yield: z.string().nullable().optional(),
  guestName: z
    .string()
    .trim()
    .max(CONTRIBUTION_LIMITS.nameLength)
    .nullable()
    .transform((name) => name || null)
    .optional(),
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
    language: z.enum(['en', 'hu']),
    features: z.object(Object.fromEntries(FEATURE_KEYS.map((key) => [key, z.boolean()]))).partial(),
    bottomNav: z
      .array(z.enum(BOTTOM_NAV_KEYS))
      .max(BOTTOM_NAV_MAX)
      .refine((keys) => new Set(keys).size === keys.length),
  })
  .partial()
const profileSchema = z
  .object({
    handle: z.string().trim().toLowerCase(),
    displayName: z
      .string()
      .trim()
      .max(100)
      .nullable()
      .transform((name) => name || null),
    language: z.enum(['en', 'hu']),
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
const orderSchema = z.object({ ids: z.array(z.string()) })
const knowledgeSchema = z.object({
  title: z.string().trim().min(1).max(KNOWLEDGE_TITLE_MAX_LENGTH),
  summary: z.string().trim().max(KNOWLEDGE_SUMMARY_MAX_LENGTH).default(''),
  keywords: z.string().trim().max(KNOWLEDGE_KEYWORDS_MAX_LENGTH).default(''),
  body: z.string().max(KNOWLEDGE_BODY_MAX_LENGTH).default(''),
})
const shoppingListSchema = z.array(
  z.object({ text: z.string().max(SHOPPING_ITEM_MAX_LENGTH), checked: z.boolean() })
)

export const api = new Hono<AppEnv>()

api.use('*', sameOriginWrites)

// Reads that visitors may make. Everything else, including any route added later, needs a valid
// Access token. The handlers decide for themselves what a visitor sees of the user's data.
const PUBLIC_READS = [
  /^\/api\/session$/,
  /^\/api\/me$/,
  /^\/api\/users\/[^/]+$/,
  /^\/api\/recipes(\/[^/]+)?$/,
  /^\/api\/tags$/,
  /^\/api\/config$/,
]

// Signing in and using a link happen before there is a user. The routes check the mode themselves.
const PUBLIC_AUTH = [
  { method: 'GET', pattern: /^\/api\/auth\/signup\/[^/]+$/ },
  { method: 'POST', pattern: /^\/api\/auth\/(login|logout|signup|reset)$/ },
]

// The one write a visitor may make: a guest submitting a recipe. The handler checks that the user
// takes contributions, the honeypot, the rate limit and the captcha.
const PUBLIC_WRITES = [{ method: 'POST', pattern: /^\/api\/users\/[^/]+\/contributions$/ }]

api.use('*', async (c, next) => {
  c.set('user', await getUser(c.env, c.req.raw))
  const method = c.req.method
  const isRead = method === 'GET' || method === 'HEAD'
  if (isRead && PUBLIC_READS.some((pattern) => pattern.test(c.req.path))) return next()
  if (
    [...PUBLIC_AUTH, ...PUBLIC_WRITES].some(
      (rule) => rule.method === method && rule.pattern.test(c.req.path)
    )
  ) {
    return next()
  }
  return requireUser(c, next)
})

// A builtin session lasts 30 days from the last visit, so each signed-in response renews the cookie.
// The auth routes set their own, and a sign-out must not bring the old one back.
api.use('*', async (c, next) => {
  await next()
  if (c.env.AUTH_MODE !== 'builtin' || !c.var.user || c.req.path.startsWith('/api/auth/')) return
  const secret = readCookie(c.req.raw, SESSION_COOKIE)
  if (secret) setSessionCookie(c, secret)
})

// Whose data a read shows: the owner named by ?owner=<handle>, else the signed-in user, else the
// only user on a single-user site. Null when there's nobody to show. `own` is true when the
// viewer is looking at their own data, which is the only case that includes private recipes.
async function readScope(c: Context<AppEnv>) {
  const viewer = c.var.user
  const handle = c.req.query('owner')
  const owner = handle
    ? await db.getUserByHandle(c.env.DB, handle)
    : (viewer ?? (await db.getSoleUser(c.env.DB)))
  return { viewer, owner, own: owner !== null && owner.id === viewer?.id }
}

api.onError((error, c) => {
  if (error instanceof ZodError) {
    const detail = error.issues.map((issue) => [...issue.path, issue.message].join(': ')).join('; ')
    return c.json({ message: `Invalid request (${detail})`, issues: error.issues }, 400)
  }
  if (error instanceof SyntaxError) {
    return c.json({ message: 'Invalid JSON body' }, 400)
  }
  if (error instanceof db.UnknownTagError) {
    return c.json({ message: 'Unknown tag reference' }, 400)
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
// A visitor on a one-user site also learns whose page to open.
api.get('/session', async (c) => {
  const user = c.var.user
  const sole = user ? null : await db.getSoleUser(c.env.DB)
  return c.json({
    editor: user !== null,
    authMode: c.env.AUTH_MODE ?? 'cloudflare-access',
    user: user ? toMe(c.env, user) : null,
    soleUser: sole ? { handle: sole.handle, displayName: sole.displayName } : null,
  })
})

// ---------- Users ----------

api.get('/me', (c) => c.json(c.var.user ? toMe(c.env, c.var.user) : null))

api.patch('/me', async (c) => {
  const user = c.var.user!
  const updates = profileSchema.parse(await c.req.json())
  if (updates.handle !== undefined) {
    if (!isValidHandle(updates.handle)) return c.json({ message: 'Invalid handle' }, 400)
    if (await db.handleTaken(c.env.DB, updates.handle, user.id)) {
      return c.json({ message: 'That handle is taken' }, 409)
    }
  }
  const updated = await db.updateUser(c.env.DB, user.id, updates)
  return c.json(toMe(c.env, updated!))
})

api.post('/me/onboarded', async (c) => {
  const updated = await db.markOnboarded(c.env.DB, c.var.user!.id)
  return c.json(toMe(c.env, updated!))
})

// Public: what a visitor needs to show a user's page.
api.get('/users/:handle', async (c) => {
  const user = await db.getUserByHandle(c.env.DB, c.req.param('handle'))
  if (!user) return c.json({ message: 'User not found' }, 404)
  return c.json({
    handle: user.handle,
    displayName: user.displayName,
    acceptsContributions: user.features.contributions && canTakeContributions(c.env),
  })
})

// ---------- Contributions ----------

// Nobody can sign in to review an inbox when AUTH_MODE is none, so the form stays closed there.
const canTakeContributions = (env: Env) => env.AUTH_MODE !== 'none'

/** The config as the client gets it: contributions can't be on where nobody can review them. */
const configFor = (env: Env, config: UserConfig): UserConfig => ({
  ...config,
  features: {
    ...config.features,
    contributions: config.features.contributions && canTakeContributions(env),
  },
})
const MAX_CONTRIBUTION_BYTES = 20_000
const SUBMIT_BY_IP = { limit: 5, window: 60 * 60 }

// Public. A guest's recipe waits in the owner's inbox. Nothing is published from here.
api.post('/users/:handle/contributions', async (c) => {
  const owner = await db.getUserByHandle(c.env.DB, c.req.param('handle'))
  if (!owner) return c.json({ message: 'User not found' }, 404)
  if (!owner.features.contributions || !canTakeContributions(c.env)) {
    return c.json({ message: 'Contributions are closed' }, 403)
  }
  const body = await c.req.text()
  if (body.length > MAX_CONTRIBUTION_BYTES) return c.json({ message: 'Submission too large' }, 413)
  const { website, captchaToken, guestName, ...draft } = contributionSchema.parse(JSON.parse(body))
  if (website) return c.json({ message: 'Invalid request' }, 400)

  const ip = clientIp(c.env, c.req.raw)
  const limited = await tooMany(c, [{ key: `contribute:ip:${ip}`, ...SUBMIT_BY_IP }])
  if (limited) return limited
  if (isCaptchaConfigured(c.env) && !(await verifyTurnstile(c.env, captchaToken, ip))) {
    return c.json({ message: 'Captcha check failed' }, 400)
  }

  const id = await db.createContribution(c.env.DB, owner.id, guestName, draft)
  if (!id) return c.json({ message: 'Submissions are closed for now' }, 409)
  return c.json({ id }, 201)
})

api.get('/contributions', async (c) => c.json(await db.listContributions(c.env.DB, c.var.user!.id)))

api.get('/contributions/count', async (c) =>
  c.json({ count: await db.countContributions(c.env.DB, c.var.user!.id) })
)

api.delete('/contributions/:id', async (c) => {
  const deleted = await db.deleteContribution(c.env.DB, c.var.user!.id, c.req.param('id'))
  return deleted
    ? c.json({ message: 'Contribution deleted' })
    : c.json({ message: 'Contribution not found' }, 404)
})

api.post('/contributions/:id/publish', async (c) => {
  const { status } = publishSchema.parse(await c.req.json())
  const recipe = await db.publishContribution(c.env.DB, c.var.user!.id, c.req.param('id'), status)
  return recipe ? c.json(recipe, 201) : c.json({ message: 'Contribution not found' }, 404)
})

api.get('/admin/users', requireAdmin, async (c) =>
  c.json((await db.listUsers(c.env.DB)).map((user) => toMe(c.env, user)))
)

// Removes the user and everything they own. The admin's own row stays, so nobody gets locked out.
api.delete('/admin/users/:id', requireAdmin, async (c) => {
  const target = await db.getUserById(c.env.DB, c.req.param('id'))
  if (!target) return c.json({ message: 'User not found' }, 404)
  if (isAdmin(c.env, target)) return c.json({ message: "The admin can't be removed" }, 400)
  await db.deleteUser(c.env.DB, target.id)
  return c.json({ message: 'User deleted' })
})

api.route('/auth', authRoutes)
api.route('/admin', adminLinkRoutes)

// ---------- Recipes ----------

// The ETag is a hash of the body, so a status change or a tag rename (neither touches updated_at)
// still reaches the client. An unchanged list costs a 304 instead of the whole library. Notes
// differ between the owner and everyone else, so the cache stays private.
api.get('/recipes', etag(), async (c) => {
  c.header('Cache-Control', 'private, no-cache')
  const archived = c.req.query('archived')
  const wantsArchived = archived === undefined ? undefined : archived === 'true'

  // Archived recipes are private: only the signed-in user's own.
  if (wantsArchived) {
    if (!c.var.user) return c.json({ message: 'Unauthorized' }, 401)
    return c.json(await db.listRecipes(c.env.DB, c.var.user.id, { archived: true }))
  }

  const { owner, own } = await readScope(c)
  if (handleNotFound(c, owner)) return c.json({ message: 'User not found' }, 404)
  if (!owner) return c.json([])
  if (own) return c.json(await db.listRecipes(c.env.DB, owner.id, { archived: wantsArchived }))
  // Notes are for the owner only
  const recipes = await db.listRecipes(c.env.DB, owner.id, { archived: false, publicOnly: true })
  return c.json(recipes.map((recipe) => ({ ...recipe, notes: [] })))
})

// A ?owner= that names nobody is a 404. No ?owner= and nobody to show is just empty.
const handleNotFound = (c: Context<AppEnv>, owner: User | null) =>
  owner === null && c.req.query('owner') !== undefined

// One recipe as JSON, or as markdown when the id ends in .md (frontmatter included, for tools).
// A .txt suffix gives the readable text meant for sharing, in the reader's language, and a .json
// suffix is accepted too, so the same suffixes work on the shared /r/ page link. Only the owner
// sees a recipe that isn't public, or one that's archived, and only the owner sees its notes. The
// text has none.
export async function serveRecipe(env: Env, param: string, viewer: User | null): Promise<Response> {
  const suffix = /\.(md|txt|json)$/.exec(param)?.[1]
  const id = suffix ? param.slice(0, -(suffix.length + 1)) : param
  const recipe = await db.getRecipe(env.DB, id, viewer?.id ?? null)
  if (!recipe) return Response.json({ message: 'Recipe not found' }, { status: 404 })

  if (suffix === 'txt') {
    const owner = recipe.ownerId ? await db.getUserById(env.DB, recipe.ownerId) : null
    const { language } = await db.getConfig(env.DB, viewer ?? owner)
    const messages = MESSAGES[language === 'hu' ? 'hu' : 'en']
    const time = formatTotalTime(recipe.totalTime, messages.Time)
    const text = recipeToText(recipe, messages.RecipeView, time)
    return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }

  const visible = viewer && viewer.id === recipe.ownerId ? recipe : { ...recipe, notes: [] }
  if (suffix !== 'md') return Response.json(visible)
  return new Response(recipeToMarkdown(visible), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  })
}

api.get('/recipes/:id', (c) => serveRecipe(c.env, c.req.param('id'), c.var.user))

api.post('/recipes', async (c) => {
  const body = await c.req.json()
  if (!Array.isArray(body) || body.length === 0) {
    return c.json({ message: 'Request body must be a non-empty array of recipes.' }, 400)
  }
  const recipes = z.array(recipeSchema).parse(body)
  return c.json(await db.createRecipes(c.env.DB, c.var.user!.id, recipes), 201)
})

api.patch('/recipes', async (c) => {
  const { ids, data } = bulkPatchSchema.parse(await c.req.json())
  const updated = []
  for (const id of ids) {
    const recipe = await db.updateRecipe(c.env.DB, c.var.user!.id, id, data)
    if (recipe) updated.push(recipe)
  }
  return c.json(updated)
})

api.put('/recipes/:id', async (c) => {
  const data = recipeSchema.parse(await c.req.json())
  const recipe = await db.updateRecipe(c.env.DB, c.var.user!.id, c.req.param('id'), data)
  return recipe ? c.json(recipe) : c.json({ message: 'Recipe not found' }, 404)
})

api.delete('/recipes/:id', async (c) => {
  const deleted = await db.deleteRecipe(c.env.DB, c.var.user!.id, c.req.param('id'))
  return deleted
    ? c.json({ message: 'Recipe deleted successfully' })
    : c.json({ message: 'Recipe not found' }, 404)
})

// ---------- Tags ----------

api.get('/tags', async (c) => {
  const { owner, own } = await readScope(c)
  if (handleNotFound(c, owner)) return c.json({ message: 'User not found' }, 404)
  if (!owner) return c.json([])
  return c.json(await db.listTags(c.env.DB, owner.id, { publicOnly: !own }))
})

api.post('/tags', async (c) => {
  const { displayName } = tagNameSchema.parse(await c.req.json())
  if (await db.tagNameTaken(c.env.DB, c.var.user!.id, displayName)) {
    return c.json({ message: `Tag '${displayName}' already exists.` }, 409)
  }
  return c.json(await db.createTag(c.env.DB, c.var.user!.id, displayName), 201)
})

api.patch('/tags/:id', async (c) => {
  const id = c.req.param('id')
  const { displayName } = tagNameSchema.parse(await c.req.json())
  if (await db.tagNameTaken(c.env.DB, c.var.user!.id, displayName, id)) {
    return c.json({ message: 'Tag name already exists' }, 409)
  }
  const tag = await db.renameTag(c.env.DB, c.var.user!.id, id, displayName)
  return tag ? c.json(tag) : c.json({ message: 'Tag not found' }, 404)
})

api.delete('/tags/:id', async (c) => {
  const deleted = await db.deleteTag(c.env.DB, c.var.user!.id, c.req.param('id'))
  return deleted ? c.json({ message: 'Tag deleted' }) : c.json({ message: 'Tag not found' }, 404)
})

// ---------- Config ----------

// The language is the signed-in user's, else the owner's whose page it is.
api.get('/config', async (c) => {
  const { viewer, owner } = await readScope(c)
  // The switches are the signed-in user's own. A visitor gets the defaults.
  const config = configFor(c.env, await db.getConfig(c.env.DB, viewer ?? owner, viewer))
  return c.json(
    isCaptchaConfigured(c.env) ? { ...config, captchaSiteKey: c.env.TURNSTILE_SITE_KEY } : config
  )
})

// The language, the feature switches and the bottom bar are the user's own.
api.patch('/config', async (c) => {
  const user = c.var.user!
  const { language, features, bottomNav } = configSchema.parse(await c.req.json())
  if (features?.contributions && !canTakeContributions(c.env)) {
    return c.json({ message: 'Contributions need sign-in' }, 400)
  }
  const updated =
    language !== undefined || features !== undefined || bottomNav !== undefined
      ? await db.updateUser(c.env.DB, user.id, { language, features, bottomNav })
      : user
  return c.json(configFor(c.env, await db.getConfig(c.env.DB, updated)))
})

// ---------- Shopping list (editor only) ----------

api.get('/shopping-list', async (c) => c.json(await db.getShoppingList(c.env.DB, c.var.user!.id)))

api.put('/shopping-list', async (c) => {
  const items = shoppingListSchema.parse(await c.req.json())
  await db.replaceShoppingList(c.env.DB, c.var.user!.id, items)
  return c.json({ message: 'Shopping list updated successfully' })
})

// ---------- Ideas (editor only) ----------

api.get('/ideas', async (c) => c.json(await db.listIdeas(c.env.DB, c.var.user!.id)))

api.post('/ideas', async (c) => {
  const input = ideaSchema.parse(await c.req.json())
  return c.json(await db.createIdea(c.env.DB, c.var.user!.id, input), 201)
})

// Registered before '/ideas/:id' so 'order' is not read as an id.
api.put('/ideas/order', async (c) => {
  const { ids } = orderSchema.parse(await c.req.json())
  return c.json(await db.reorderIdeas(c.env.DB, c.var.user!.id, ids))
})

api.put('/ideas/:id', async (c) => {
  const input = ideaSchema.parse(await c.req.json())
  const idea = await db.updateIdea(c.env.DB, c.var.user!.id, c.req.param('id'), input)
  return idea ? c.json(idea) : c.json({ message: 'Idea not found' }, 404)
})

api.delete('/ideas/:id', async (c) => {
  const deleted = await db.deleteIdea(c.env.DB, c.var.user!.id, c.req.param('id'))
  return deleted
    ? c.json({ message: 'Idea deleted successfully' })
    : c.json({ message: 'Idea not found' }, 404)
})

api.post('/ideas/:id/develop', async (c) => {
  const recipe = await db.developIdea(c.env.DB, c.var.user!.id, c.req.param('id'))
  return recipe ? c.json(recipe, 201) : c.json({ message: 'Idea not found' }, 404)
})

// Undoes 'develop': removes the recipe and puts the idea back in its place.
api.post('/ideas/restore', async (c) => {
  const { recipeId, idea, index } = ideaRestoreSchema.parse(await c.req.json())
  const result = await db.undevelopIdea(c.env.DB, c.var.user!.id, recipeId, idea, index)
  return result === 'restored'
    ? c.json(await db.listIdeas(c.env.DB, c.var.user!.id))
    : c.json({ message: 'The recipe was edited, so it was kept' }, 409)
})

// ---------- Knowledge base (editor only) ----------

api.get('/knowledge', async (c) => c.json(await db.listEntries(c.env.DB, c.var.user!.id)))

api.get('/knowledge/:id', async (c) => {
  const entry = await db.getEntry(c.env.DB, c.var.user!.id, c.req.param('id'))
  return entry ? c.json(entry) : c.json({ message: 'Entry not found' }, 404)
})

api.post('/knowledge', async (c) => {
  const input = knowledgeSchema.parse(await c.req.json())
  return c.json(await db.createEntry(c.env.DB, c.var.user!.id, input), 201)
})

// Registered before '/knowledge/:id' so 'order' is not read as an id.
api.put('/knowledge/order', async (c) => {
  const { ids } = orderSchema.parse(await c.req.json())
  return c.json(await db.reorderEntries(c.env.DB, c.var.user!.id, ids))
})

api.put('/knowledge/:id', async (c) => {
  const input = knowledgeSchema.parse(await c.req.json())
  const entry = await db.updateEntry(c.env.DB, c.var.user!.id, c.req.param('id'), input)
  return entry ? c.json(entry) : c.json({ message: 'Entry not found' }, 404)
})

api.delete('/knowledge/:id', async (c) => {
  const deleted = await db.deleteEntry(c.env.DB, c.var.user!.id, c.req.param('id'))
  return deleted
    ? c.json({ message: 'Entry deleted successfully' })
    : c.json({ message: 'Entry not found' }, 404)
})

// ---------- Import / export (editor only) ----------

api.get('/export', async (c) => c.json(await db.exportAll(c.env.DB, c.var.user!)))

api.post('/import', async (c) => {
  const body = await c.req.json()
  if (!isValidDatabaseSchema(body)) {
    return c.json({ message: 'Invalid data format - please check your JSON structure' }, 400)
  }
  const data = normalizeImportData(body)
  const uniqueCheck = validateUniqueIds(data)
  if (!uniqueCheck.valid) return c.json({ message: uniqueCheck.error }, 400)

  await db.importAll(c.env.DB, c.var.user!, data)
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
