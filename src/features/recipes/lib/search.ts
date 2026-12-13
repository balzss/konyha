import type { Recipe } from '@shared/types'

export type ContentMatchKind = 'ingredient' | 'instruction' | 'note'

export type ContentMatch = {
  kind: ContentMatchKind
  text: string
}

export type SearchResults = {
  readyTitleMatches: Recipe[]
  developmentTitleMatches: Recipe[]
  /** Recipes whose title doesn't match but whose ingredients, instructions or notes do */
  contentMatches: Array<{ recipe: Recipe; match: ContentMatch }>
}

// Regex to strip diacritical marks for accent-insensitive search
const diacriticsRegex = /[̀-ͯ]/g
export const normalize = (str: string) =>
  str.toLowerCase().normalize('NFD').replace(diacriticsRegex, '')

/** The normalized words of a query. A recipe matches when it contains every one of them. */
export const searchWords = (query: string) => normalize(query).split(/\s+/).filter(Boolean)

const countWords = (text: string, words: string[]) => {
  const normalized = normalize(text)
  return words.filter((word) => normalized.includes(word)).length
}

/** The line with the most query words. The first one wins a tie, so ingredients beat instructions and notes. */
function findContentMatch(recipe: Recipe, words: string[]): ContentMatch | undefined {
  let best: ContentMatch | undefined
  let bestCount = 0
  const consider = (kind: ContentMatchKind, text: string) => {
    const count = countWords(text, words)
    if (count > bestCount) {
      best = { kind, text }
      bestCount = count
    }
  }

  for (const group of recipe.ingredients) {
    for (const item of group.items) consider('ingredient', item)
  }
  for (const text of recipe.instructions) consider('instruction', text)
  for (const text of recipe.notes) consider('note', text)
  return best
}

/** Whether every word appears somewhere in the recipe, not necessarily on the same line. */
function matchesEveryWord(recipe: Recipe, words: string[]) {
  const text = normalize(
    [
      recipe.title,
      ...recipe.ingredients.flatMap((group) => group.items),
      ...recipe.instructions,
      ...recipe.notes,
    ].join('\n')
  )
  return words.every((word) => text.includes(word))
}

/**
 * Splits recipes into search result groups. A recipe lands in one group only:
 * a title match (every word is in the title) wins over a content match (every word is
 * somewhere in the recipe). Input order is kept within each group, except that titles
 * starting with the first word come first.
 */
export function searchRecipes(recipes: Recipe[], query: string): SearchResults {
  const words = searchWords(query)
  const results: SearchResults = {
    readyTitleMatches: [],
    developmentTitleMatches: [],
    contentMatches: [],
  }
  if (words.length === 0) return results

  const prefixRank = (recipe: Recipe) => (normalize(recipe.title).startsWith(words[0]) ? 0 : 1)
  const byPrefix = (a: Recipe, b: Recipe) => prefixRank(a) - prefixRank(b)

  for (const recipe of recipes) {
    const title = normalize(recipe.title)
    if (words.every((word) => title.includes(word))) {
      const group =
        recipe.status === 'ready' ? results.readyTitleMatches : results.developmentTitleMatches
      group.push(recipe)
      continue
    }
    if (!matchesEveryWord(recipe, words)) continue
    const match = findContentMatch(recipe, words)
    if (match) results.contentMatches.push({ recipe, match })
  }

  // Array.prototype.sort is stable, so the user's chosen sort survives within a rank
  results.readyTitleMatches.sort(byPrefix)
  results.developmentTitleMatches.sort(byPrefix)
  return results
}
