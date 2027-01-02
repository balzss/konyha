/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  RECIPE_STATUSES,
  parseStoredBottomNav,
  parseStoredFeatures,
  type DatabaseSchema,
  type Tag,
  type UserConfig,
} from './types'
import { isGroupData, normalizeIngredients, parseStoredIngredients } from './ingredients'
import { normalizeTotalTime } from './time'

/**
 * Validation functions for import data
 */

function isValidTag(obj: unknown): obj is Tag {
  if (typeof obj !== 'object' || obj === null) return false
  const record = obj as Record<string, unknown>

  return (
    'id' in record &&
    typeof record.id === 'string' &&
    'displayName' in record &&
    typeof record.displayName === 'string'
  )
}

// `features` is optional here: exports from before the switches existed don't carry it
function isValidUserConfig(obj: unknown): obj is UserConfig {
  if (typeof obj !== 'object' || obj === null) return false
  const record = obj as Record<string, unknown>

  return 'language' in record && typeof record.language === 'string'
}

// Import-specific recipe validation (handles legacy format)
function isValidImportRecipe(obj: unknown): obj is any {
  if (typeof obj !== 'object' || obj === null) return false
  const record = obj as Record<string, unknown>

  const hasBasicFields =
    'id' in record &&
    typeof record.id === 'string' &&
    'title' in record &&
    typeof record.title === 'string' &&
    'ingredients' in record &&
    Array.isArray(record.ingredients) &&
    'instructions' in record &&
    Array.isArray(record.instructions) &&
    'tags' in record &&
    Array.isArray(record.tags)

  if (!hasBasicFields) return false

  // Validate ingredients (either GroupData[] or string[])
  const ingredients = record.ingredients as unknown[]
  // Either format, never a mix: legacy string[] or GroupData[]
  const validIngredients =
    ingredients.every((ing) => typeof ing === 'string') || ingredients.every(isGroupData)

  if (!validIngredients) return false

  // Validate instructions
  const instructions = record.instructions as unknown[]
  if (!instructions.every((inst: unknown) => typeof inst === 'string')) {
    return false
  }

  // Validate tags (either string[] or Tag[])
  const tags = record.tags as unknown[]
  const validTags = tags.every((tag) => {
    // Support legacy string[] format
    if (typeof tag === 'string') return true
    // Support new Tag format
    return isValidTag(tag)
  })

  return validTags
}

export function isValidDatabaseSchema(obj: unknown): obj is DatabaseSchema {
  if (typeof obj !== 'object' || obj === null) return false
  const record = obj as Record<string, unknown>

  return (
    'recipes' in record &&
    Array.isArray(record.recipes) &&
    record.recipes.every(isValidImportRecipe) &&
    'tags' in record &&
    Array.isArray(record.tags) &&
    record.tags.every(isValidTag) &&
    'userConfig' in record &&
    isValidUserConfig(record.userConfig)
  )
}

/**
 * Normalize import data to match current schema
 */
export function normalizeImportData(data: any): DatabaseSchema {
  // A file may carry a site `name`. Nothing reads it, so it is left out.
  const { name: _name, ...userConfig } = data.userConfig
  return {
    ...data,
    recipes: data.recipes.map((recipe: any) => {
      // Normalize ingredients to GroupData[] format
      const ingredients = normalizeIngredients(parseStoredIngredients(recipe.ingredients))

      // Normalize tags to Tag[] format
      let tags = recipe.tags
      if (Array.isArray(tags) && tags.length > 0 && typeof tags[0] === 'string') {
        tags = tags.map((tagId: string) => {
          const tagData = data.tags.find((t: any) => t.id === tagId)
          return tagData || { id: tagId, displayName: tagId }
        })
      }

      // Handle legacy metadata format
      const rawTotalTime = recipe.metadata?.totalTime || recipe.totalTime || null
      const totalTime = rawTotalTime ? normalizeTotalTime(rawTotalTime) || null : null
      const yield_ = recipe.metadata?.yield || recipe.yield || null

      // Normalize dates
      const createdAt = recipe.createdAt ? new Date(recipe.createdAt) : new Date()
      const updatedAt = recipe.lastModified
        ? new Date(recipe.lastModified)
        : recipe.updatedAt
          ? new Date(recipe.updatedAt)
          : new Date()

      return {
        ...recipe,
        ingredients,
        // Files from before notes existed have none. Anything that isn't text is dropped.
        notes: Array.isArray(recipe.notes)
          ? recipe.notes.filter((note: unknown) => typeof note === 'string')
          : [],
        tags,
        totalTime,
        yield: yield_,
        // Files from before contributions existed have none. Anything that isn't text is dropped.
        guestName:
          typeof recipe.guestName === 'string' && recipe.guestName ? recipe.guestName : null,
        createdAt,
        updatedAt,
        archived: recipe.archived || false,
        // Files from before statuses existed, and files with the old 'ready', hold public recipes
        status: RECIPE_STATUSES.includes(recipe.status) ? recipe.status : 'ready_public',
      }
    }),
    userConfig: {
      ...userConfig,
      language: data.userConfig.language || 'en',
      // Files from before feature switches existed have none, and importing one leaves the user's
      // switches alone. Anything that isn't a boolean is dropped.
      features: parseStoredFeatures(JSON.stringify(data.userConfig.features ?? {})),
      // Files from before the bottom bar was configurable have none, and importing one leaves the
      // user's bar alone.
      bottomNav: Array.isArray(data.userConfig.bottomNav)
        ? parseStoredBottomNav(JSON.stringify(data.userConfig.bottomNav))
        : undefined,
    },
    shoppingList: data.shoppingList || [],
    // Files from before ideas existed have none. Entries without an id and a title are dropped.
    ideas: Array.isArray(data.ideas)
      ? data.ideas
          .filter(
            (idea: any) =>
              typeof idea?.id === 'string' && typeof idea?.title === 'string' && idea.title !== ''
          )
          .map((idea: any) => ({
            id: idea.id,
            title: idea.title,
            notes: Array.isArray(idea.notes)
              ? idea.notes.filter((note: unknown) => typeof note === 'string')
              : [],
            createdAt:
              typeof idea.createdAt === 'string' ? idea.createdAt : new Date().toISOString(),
          }))
      : [],
    // Files from before the knowledge base existed have none. Entries without an id and a title are dropped.
    knowledge: Array.isArray(data.knowledge)
      ? data.knowledge
          .filter(
            (entry: any) =>
              typeof entry?.id === 'string' &&
              typeof entry?.title === 'string' &&
              entry.title !== ''
          )
          .map((entry: any) => {
            const createdAt =
              typeof entry.createdAt === 'string' ? entry.createdAt : new Date().toISOString()
            return {
              id: entry.id,
              title: entry.title,
              summary: typeof entry.summary === 'string' ? entry.summary : '',
              keywords: typeof entry.keywords === 'string' ? entry.keywords : '',
              body: typeof entry.body === 'string' ? entry.body : '',
              createdAt,
              updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : createdAt,
            }
          })
      : [],
  }
}

/**
 * Validate uniqueness of IDs
 */
export function validateUniqueIds(data: DatabaseSchema): { valid: boolean; error?: string } {
  // Check recipe ID uniqueness
  const recipeIds = new Set<string>()
  for (const recipe of data.recipes) {
    if (recipeIds.has(recipe.id)) {
      return { valid: false, error: `Duplicate recipe ID: ${recipe.id}` }
    }
    recipeIds.add(recipe.id)
  }

  // Check tag ID uniqueness
  const tagIds = new Set<string>()
  for (const tag of data.tags) {
    if (tagIds.has(tag.id)) {
      return { valid: false, error: `Duplicate tag ID: ${tag.id}` }
    }
    tagIds.add(tag.id)
  }

  // Check idea ID uniqueness
  const ideaIds = new Set<string>()
  for (const idea of data.ideas) {
    if (ideaIds.has(idea.id)) {
      return { valid: false, error: `Duplicate idea ID: ${idea.id}` }
    }
    ideaIds.add(idea.id)
  }

  // Check knowledge entry ID uniqueness
  const entryIds = new Set<string>()
  for (const entry of data.knowledge) {
    if (entryIds.has(entry.id)) {
      return { valid: false, error: `Duplicate knowledge entry ID: ${entry.id}` }
    }
    entryIds.add(entry.id)
  }

  return { valid: true }
}
