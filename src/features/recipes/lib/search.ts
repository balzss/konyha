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
  contentMatches: Array<{ recipe: Recipe; matches: ContentMatch[] }>
}

// Regex to strip diacritical marks for accent-insensitive search
const diacriticsRegex = /[̀-ͯ]/g
export const normalize = (str: string) =>
  str.toLowerCase().normalize('NFD').replace(diacriticsRegex, '')

/** The normalized words of a query. A recipe matches when it contains every one of them. */
export const searchWords = (query: string) => normalize(query).split(/\s+/).filter(Boolean)

/**
 * The lines that show why a recipe matched: the line with the most query words first,
 * then the line that adds the most words that are still missing, until every word the
 * content can supply is shown. Earlier lines win ties, so ingredients come before steps and notes.
 */
function findContentMatches(recipe: Recipe, words: string[]): ContentMatch[] {
  const lines: Array<ContentMatch & { found: Set<string> }> = []
  const addLine = (kind: ContentMatchKind, text: string) => {
    const normalized = normalize(text)
    const found = new Set(words.filter((word) => normalized.includes(word)))
    if (found.size > 0) lines.push({ kind, text, found })
  }
  for (const group of recipe.ingredients) {
    for (const item of group.items) addLine('ingredient', item)
  }
  for (const text of recipe.instructions) addLine('instruction', text)
  for (const text of recipe.notes) addLine('note', text)

  const missing = new Set(words)
  const matches: ContentMatch[] = []
  while (missing.size > 0) {
    let best: (typeof lines)[number] | undefined
    let bestCount = 0
    for (const line of lines) {
      const count = [...line.found].filter((word) => missing.has(word)).length
      if (count > bestCount) {
        best = line
        bestCount = count
      }
    }
    if (!best) break
    matches.push({ kind: best.kind, text: best.text })
    for (const word of best.found) missing.delete(word)
  }
  return matches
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
    results.contentMatches.push({ recipe, matches: findContentMatches(recipe, words) })
  }

  // Array.prototype.sort is stable, so the user's chosen sort survives within a rank
  results.readyTitleMatches.sort(byPrefix)
  results.developmentTitleMatches.sort(byPrefix)
  return results
}
