/** The page of the user with this handle, or the front door when there is none. */
export const getUserUrl = (handle: string | null): string => (handle ? `/u/${handle}` : '/')

/** The API query that scopes a read to a user's page. Empty when the server should pick. */
export const ownerQuery = (handle: string | null): string =>
  handle ? `?owner=${encodeURIComponent(handle)}` : ''

export const getRecipeViewUrl = (recipeId: string): string => `/r/${recipeId}`
export const getRecipeEditUrl = (recipeId: string): string => `/r/${recipeId}/edit`
