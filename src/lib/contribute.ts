type ContributeState = {
  /** The handle of the page being shown */
  handle: string | null
  /** The page belongs to the viewer */
  isOwn: boolean
  /** Whether the session, and so `isOwn`, is still unknown */
  loading: boolean
  /** The page owner's switch, once their profile has loaded */
  acceptsContributions: boolean | undefined
}

/**
 * Whether to offer the contribute link. `hold` is for a page that will show it once the session
 * loads: the link keeps its space but stays invisible, so the controls next to it don't shift.
 * Pages whose owner doesn't take contributions never hold space.
 */
export function contributeVisibility({
  handle,
  isOwn,
  loading,
  acceptsContributions,
}: ContributeState): 'show' | 'hold' | 'hide' {
  if (!handle || !acceptsContributions) return 'hide'
  if (loading) return 'hold'
  return isOwn ? 'hide' : 'show'
}
