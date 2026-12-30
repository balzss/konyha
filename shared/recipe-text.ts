import { ingredientsToMarkdownLines } from './ingredients'
import type { Recipe } from './types'

export type RecipeTextLabels = { ingredients: string; instructions: string }

/**
 * Serialize a Recipe into markdown meant for people to read and paste into chats or notes.
 * Unlike recipeToMarkdown it has no frontmatter or status, and it leaves out the private notes.
 * `totalTime` is the already formatted time, since the unit names depend on the language.
 */
export function recipeToText(
  recipe: Pick<Recipe, 'title' | 'ingredients' | 'instructions' | 'yield'>,
  labels: RecipeTextLabels,
  totalTime: string
): string {
  const details = [recipe.yield, totalTime].filter(Boolean).join(' · ')
  // Blank lines keep headings, group names and steps apart when the text is pasted into a chat or note
  const ingredients = ingredientsToMarkdownLines(recipe.ingredients).flatMap((line, idx) =>
    idx > 0 && line.startsWith('### ') ? ['', line] : [line]
  )
  const instructions = recipe.instructions.map((step, idx) => `${idx + 1}. ${step}`)

  const sections = [
    [`# ${recipe.title}`, ...(details ? ['', details] : [])],
    ingredients.length ? [`## ${labels.ingredients}`, '', ...ingredients] : [],
    instructions.length ? [`## ${labels.instructions}`, '', instructions.join('\n\n')] : [],
  ]
  return sections
    .filter((lines) => lines.length)
    .map((lines) => lines.join('\n'))
    .join('\n\n')
}
