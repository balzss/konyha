const VOWEL = /^[aáeéiíoóöőuúüű]/i
const LEADING_PUNCTUATION = /^[^\p{L}\p{N}]+/u

/**
 * The Hungarian definite article that goes before `word`: "az" before a vowel
 * sound, "a" before a consonant. Numbers follow how they are spoken, so 1 (egy),
 * 5 (öt, ötven, ötszáz) and 1000–1999 (ezer) take "az".
 */
function huArticle(word: string): 'a' | 'az' {
  const start = word.replace(LEADING_PUNCTUATION, '')
  if (/^\d/.test(start)) {
    const digits = start.match(/^\d+/)![0]
    if (digits.startsWith('5')) return 'az'
    const n = Number(digits)
    return n === 1 || (n >= 1000 && n <= 1999) ? 'az' : 'a'
  }
  return VOWEL.test(start) ? 'az' : 'a'
}

/**
 * The definite article to put before `word` in `locale`, for messages that take an
 * `{article}` parameter. Languages whose article doesn't depend on the next word get ''.
 */
export function getArticle(locale: string, word: string): string {
  return locale === 'hu' ? huArticle(word) : ''
}
