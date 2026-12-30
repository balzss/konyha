// Recipe parsing & serialization utilities extracted from raw-view for reuse.
import { RECIPE_STATUSES, type GroupData, type RecipeStatus } from '@shared/types'
import { normalizeIngredients } from '@shared/ingredients'
import { normalizeTotalTime } from '@shared/time'
import { READY_STATUS } from '@/lib/client-mode'

type ParsedRecipe = {
  title: string
  ingredients: GroupData[]
  instructions: string[]
  notes: string[]
  yield: string
  totalTime: string
  /** Absent when the markdown doesn't say */
  status?: RecipeStatus
}

const NOTES_HEADING = /^##\s+notes\s*$/i
const INGREDIENT_GROUP_HEADING = /^###\s+(.+)$/

/**
 * Parse a markdown document that may contain one or multiple recipes.
 * A new recipe starts at a line beginning with `# `.
 */
export function parseMarkdown(md: string): ParsedRecipe[] {
  const lines = md.split(/\r?\n/).map((l) => l.replace(/\s+$/, '')) // trim right only
  if (!lines.length) return []

  const recipes: ParsedRecipe[] = []
  let currentRecipeLines: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('# ') && currentRecipeLines.length > 0) {
      const recipe = parseSingleRecipe(currentRecipeLines.join('\n'))
      if (recipe) recipes.push(recipe)
      currentRecipeLines = [line]
    } else {
      currentRecipeLines.push(line)
    }
  }

  if (currentRecipeLines.length > 0) {
    const recipe = parseSingleRecipe(currentRecipeLines.join('\n'))
    if (recipe) recipes.push(recipe)
  }
  return recipes
}

/** Parse a single recipe markdown block (must start with `# Title`). */
export function parseSingleRecipe(md: string): ParsedRecipe | null {
  const lines = md.split(/\r?\n/).map((l) => l.replace(/\s+$/, '')) // trim right only
  if (!lines.length) return null

  let i = 0
  while (i < lines.length && lines[i].trim() === '') i++
  if (i >= lines.length) return null

  const titleLine = lines[i]
  if (!titleLine.startsWith('# ')) return null
  const title = titleLine.slice(2).trim()
  if (!title) return null
  i++

  let yieldValue = ''
  let totalTimeValue = ''
  let statusValue: RecipeStatus | undefined

  while (i < lines.length && lines[i].trim() === '') i++

  if (i < lines.length && lines[i] === '---') {
    i++
    while (i < lines.length && lines[i] !== '---') {
      const line = lines[i].trim()
      if (line) {
        const kv = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.+)$/.exec(line)
        if (kv) {
          const key = kv[1].toLowerCase()
          const value = kv[2].trim()
          if (key === 'yield' || key === 'servings') yieldValue = value
          else if (key === 'time' || key === 'total_time' || key === 'duration')
            totalTimeValue = normalizeTotalTime(value)
          else if (key === 'status') {
            // Markdown from before the status split says plain "ready"
            const status = value.toLowerCase() === 'ready' ? READY_STATUS : value.toLowerCase()
            statusValue = RECIPE_STATUSES.find((s) => s === status) ?? statusValue
          }
        }
      }
      i++
    }
    if (i < lines.length && lines[i] === '---') i++
  }

  while (i < lines.length && lines[i].trim() === '') i++

  // Bullets are ingredients; a `### Label` heading starts a new group. A bare bullet is skipped,
  // and one blank line is tolerated when a heading follows it.
  const ingredients: GroupData[] = []
  let group: GroupData | null = null
  while (i < lines.length) {
    const line = lines[i].trim()
    if (line === '') {
      let next = i
      while (next < lines.length && lines[next].trim() === '') next++
      if (group && INGREDIENT_GROUP_HEADING.test(lines[next]?.trim() ?? '')) {
        i = next
        continue
      }
      break
    }
    const heading = INGREDIENT_GROUP_HEADING.exec(line)
    if (heading) {
      group = { label: heading[1].trim(), items: [] }
      ingredients.push(group)
    } else if (/^[-*](\s|$)/.test(line)) {
      const item = line.replace(/^[-*]\s*/, '').trim()
      if (item) {
        if (!group) {
          group = { label: '', items: [] }
          ingredients.push(group)
        }
        group.items.push(item)
      }
    } else {
      break
    }
    i++
  }

  while (i < lines.length && lines[i].trim() === '') i++

  // Everything after the ingredients is a step, until a "## Notes" heading starts the notes
  const instructions: string[] = []
  const notes: string[] = []
  let inNotes = false
  while (i < lines.length) {
    let line = lines[i].trim()
    i++
    if (line === '') continue
    if (NOTES_HEADING.test(line)) {
      inNotes = true
      continue
    }
    if (inNotes) {
      notes.push(line.replace(/^[-*]\s+/, ''))
    } else {
      line = line.replace(/^(?:\d+[.)]|[-*])\s+/, '')
      instructions.push(line)
    }
  }

  return {
    title,
    ingredients: normalizeIngredients(ingredients),
    instructions,
    notes,
    yield: yieldValue,
    totalTime: totalTimeValue,
    status: statusValue,
  }
}
