/** Pages opened from a list that close with an arrow or X: recipes and knowledge entries. */
export const isDetailPage = (pathname: string) =>
  pathname.startsWith('/r/') || pathname.startsWith('/knowledge/')
