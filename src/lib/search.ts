// Regex to strip diacritical marks for accent-insensitive search
const diacriticsRegex = /[̀-ͯ]/g
export const normalize = (str: string) =>
  str.toLowerCase().normalize('NFD').replace(diacriticsRegex, '')

/** The normalized words of a query. An item matches when it contains every one of them. */
export const searchWords = (query: string) => normalize(query).split(/\s+/).filter(Boolean)
