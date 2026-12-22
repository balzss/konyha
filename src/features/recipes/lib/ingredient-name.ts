import { normalize } from '@/features/recipes/lib/search'
import { stripLeadingAmount } from '@/features/recipes/lib/scale-quantity'

/** Words this short are mostly units ("g", "kg", "dl", "ek") and carry no meaning on their own */
const MIN_WORD_LENGTH = 3

/** The part of a line that names the ingredient: without parentheses and anything after a comma */
const head = (text: string) => text.replace(/\([^)]*\)/g, ' ').split(',')[0]

/**
 * What an ingredient line says once the amount, parentheses and prep notes are gone, ignoring case
 * and accents: "2 Tojás" and "tojas" give the same name, "3 garlic cloves, minced" gives "garlic cloves".
 */
export function ingredientName(text: string) {
  return normalize(stripLeadingAmount(head(text)))
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * The meaningful words of a line. Digits, punctuation and units written as one or two letters are
 * dropped, so "1kg potatoes", "1 kg potatoes" and "potatoes" share the word "potatoes".
 */
export function ingredientWords(text: string) {
  const words = normalize(head(text))
    .split(/[^\p{L}\p{M}]+/u)
    .filter((word) => [...word].length >= MIN_WORD_LENGTH)
  return new Set(words)
}

/** True when every word of the shorter line is in the longer one: "sugar" in "2 tbsp sugar" */
export function sharesWords(a: ReadonlySet<string>, b: ReadonlySet<string>) {
  if (a.size === 0 || b.size === 0) return false
  const [shorter, longer] = a.size <= b.size ? [a, b] : [b, a]
  return [...shorter].every((word) => longer.has(word))
}
