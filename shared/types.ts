export type GroupData = {
  label: string
  items: string[]
}

export const RECIPE_STATUSES = ['development', 'ready_private', 'ready_public'] as const
export type RecipeStatus = (typeof RECIPE_STATUSES)[number]

/** True for both ready values: the recipe is finished, whoever may see it. */
export const isReady = (status: RecipeStatus) => status !== 'development'

/** A person with an account on the instance. */
export type User = {
  id: string
  handle: string
  displayName: string | null
  identity: string
  language: string | null
  /** The user's feature switches, defaults filled in */
  features: Features
  /** The features the user put in the mobile bottom bar, in order */
  bottomNav: BottomNavKey[]
  createdAt: string
  /** When the user finished or skipped the first-run setup, null until then */
  onboardedAt: string | null
}

/** The signed-in user, as the session reports them */
export type Me = User & { isAdmin: boolean }

/** How a page names the person whose recipes it shows. */
export type OwnerRef = {
  handle: string
  displayName: string | null
  /** Set by `GET /api/users/:handle`, which the contribute form reads */
  acceptsContributions?: boolean
}

export type Recipe = {
  id: string
  /** Null for a recipe no user has claimed yet */
  ownerId?: string | null
  /** Set on a single recipe, not in lists */
  owner?: OwnerRef | null
  title: string
  ingredients: GroupData[]
  instructions: string[]
  /** Tips, substitutions and anything else worth remembering, one per entry */
  notes: string[]
  tags: Tag[]
  archived?: boolean
  status: RecipeStatus
  totalTime: string | null
  yield: string | null
  /** Who contributed the recipe, shown next to it. Null for the owner's own. */
  guestName?: string | null
  createdAt: Date
  updatedAt: Date
}

/** The part of a recipe the user edits. Carried between form and markdown mode. */
export type RecipeDraft = Pick<
  Recipe,
  'title' | 'ingredients' | 'instructions' | 'notes' | 'tags' | 'totalTime' | 'yield' | 'status'
> & { guestName?: string | null }

export type Tag = {
  id: string
  displayName: string
}

/** A tag with the number of active (not archived) recipes that carry it */
export type TagWithCount = Tag & { recipeCount: number }

// SQLite's NOCASE only folds ASCII, so accented names (á, é, ő) would sort after z
const tagCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

/** Tags in display order: alphabetical, ignoring case and accents. Returns a new array. */
export const sortTags = <T extends Tag>(tags: T[]): T[] =>
  [...tags].sort((a, b) => tagCollator.compare(a.displayName, b.displayName))

export type SortOption =
  | 'random'
  | 'title-asc'
  | 'title-desc'
  | 'updated-asc'
  | 'updated-desc'
  | 'time-asc'
  | 'time-desc'

/** Parts of the interface the editor can switch off. Recipes, tags, settings and export are always on. */
export const FEATURE_KEYS = [
  'shoppingList',
  'ideas',
  'knowledge',
  'contributions',
  'archive',
] as const
export type FeatureKey = (typeof FEATURE_KEYS)[number]

/** The features that can sit in the mobile bottom bar. The archive is a place to look, not to jump to. */
export const BOTTOM_NAV_KEYS = ['shoppingList', 'ideas', 'knowledge', 'contributions'] as const
export type BottomNavKey = (typeof BOTTOM_NAV_KEYS)[number]
export type Features = Record<FeatureKey, boolean>

export const DEFAULT_FEATURES: Features = {
  shoppingList: true,
  ideas: true,
  archive: false,
  knowledge: true,
  contributions: false,
}

/** The switches a user has set, from the JSON in their row. Unknown keys and non-booleans are dropped. */
export function parseStoredFeatures(text: string | null | undefined): Partial<Features> {
  let parsed: unknown
  try {
    parsed = text ? JSON.parse(text) : {}
  } catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null) return {}
  const record = parsed as Record<string, unknown>
  return Object.fromEntries(
    FEATURE_KEYS.flatMap((key) => (typeof record[key] === 'boolean' ? [[key, record[key]]] : []))
  )
}

/** Every switch, with the defaults filling in what the user hasn't set. */
export const resolveFeatures = (stored: Partial<Features>): Features => ({
  ...DEFAULT_FEATURES,
  ...stored,
})

/** The most features a user can put in the mobile bottom bar. */
export const BOTTOM_NAV_MAX = 3

/** The bottom bar's features for a user who hasn't chosen. */
export const DEFAULT_BOTTOM_NAV: BottomNavKey[] = ['shoppingList', 'ideas']

/**
 * The features a user chose for the bottom bar, in order, from the JSON in their row. Null means
 * they haven't chosen. Unknown keys and repeats are dropped, and the list is cut at the limit.
 */
export function parseStoredBottomNav(text: string | null | undefined): BottomNavKey[] {
  let parsed: unknown
  try {
    parsed = text ? JSON.parse(text) : null
  } catch {
    return DEFAULT_BOTTOM_NAV
  }
  if (!Array.isArray(parsed)) return DEFAULT_BOTTOM_NAV
  const keys = parsed.filter((key): key is BottomNavKey => BOTTOM_NAV_KEYS.includes(key))
  return [...new Set(keys)].slice(0, BOTTOM_NAV_MAX)
}

/** What `GET /api/config` returns: the config plus the captcha site key when the instance has one. */
export type ConfigResponse = UserConfig & { captchaSiteKey?: string }

export type UserConfig = {
  language: string
  features: Features
  /** The features in the mobile bottom bar, in order. Each also needs its switch on. */
  bottomNav: BottomNavKey[]
}

/** Longest text a shopping list item can have; the worker rejects more. */
export const SHOPPING_ITEM_MAX_LENGTH = 500

export type ShoppingListItem = {
  text: string
  checked: boolean
}

/** A recipe worth developing someday. The list is ordered by priority, first is next. */
export type Idea = {
  id: string
  title: string
  /** Things to try, things to keep in mind, source URLs. They become the recipe's notes. */
  notes: string[]
  createdAt: string
}

export const KNOWLEDGE_TITLE_MAX_LENGTH = 200
export const KNOWLEDGE_SUMMARY_MAX_LENGTH = 300
export const KNOWLEDGE_KEYWORDS_MAX_LENGTH = 200
export const KNOWLEDGE_BODY_MAX_LENGTH = 20000

/** A cooking fact that isn't a recipe. Editor-only. */
export type KnowledgeEntry = {
  id: string
  title: string
  /** A line or two shown on the card in the list */
  summary: string
  /** Free text, comma separated. Only used by search. */
  keywords: string
  /** Plain text with a few formatting rules, see KnowledgeBody */
  body: string
  createdAt: string
  updatedAt: string
}

/** Router state on the editor page of a recipe that was just made from an idea. Lets Close undo it. */
export type FromIdeaState = { fromIdea: { idea: Idea; index: number } }

/** Router state on the new-recipe page when it opens a guest's submission. Saving deletes the submission. */
export type FromContributionState = { fromContribution: Contribution }

export type DatabaseSchema = {
  recipes: Recipe[]
  tags: Tag[]
  /** A file may leave out the features and the bottom bar, or carry only some of the features */
  userConfig: Omit<UserConfig, 'features' | 'bottomNav'> & {
    features?: Partial<Features>
    bottomNav?: BottomNavKey[]
  }
  shoppingList: ShoppingListItem[]
  ideas: Idea[]
  knowledge: KnowledgeEntry[]
}

/** The limits on what a guest may submit. The form and the worker both read them. */
export const CONTRIBUTION_LIMITS = {
  nameLength: 100,
  titleLength: 500,
  timeLength: 100,
  yieldLength: 100,
  stepLength: 2000,
  noteLength: 2000,
  steps: 50,
  notes: 20,
  itemsPerGroup: 100,
  /** Pending submissions one user holds before the form closes */
  pending: 50,
} as const

/** What a guest fills in. Tags and status stay with the owner. */
export type ContributionDraft = {
  title: string
  ingredients: GroupData[]
  instructions: string[]
  notes: string[]
  totalTime: string | null
  yield: string | null
  /** The guest agreed to have it published. The owner still decides. */
  allowPublic: boolean
}

/** A submission waiting in the owner's inbox */
export type Contribution = ContributionDraft & {
  id: string
  guestName: string
  createdAt: string
}
