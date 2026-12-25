import { createContext, useContext } from 'react'
import { useParams } from 'react-router-dom'
import { useSession } from '@/app/providers/SessionProvider'
import { getRememberedOwner } from '@/lib/remembered-owner'

/** Set by a page whose owner isn't in its URL, such as a recipe page. */
export const PageOwnerContext = createContext<string | undefined>(undefined)

/**
 * Whose recipes the page shows: the handle in the URL (/u/:handle), else the one `PageShell` was
 * given, else (for a visitor) the last owner they viewed, else the signed-in user. Without any of
 * them the handle is null and the server picks the site's only user.
 */
export function usePageOwner() {
  const { handle: urlHandle } = useParams()
  const contextHandle = useContext(PageOwnerContext)
  const { user, soleUser, loading: sessionLoading } = useSession()

  // A visitor has no page of their own, so pages without an owner keep the one they came from
  const handle =
    urlHandle ?? contextHandle ?? (user ? null : getRememberedOwner()) ?? user?.handle ?? null
  return {
    handle,
    /** True when the signed-in user is looking at their own page */
    isOwn: handle !== null && handle === user?.handle,
    /**
     * Whether pages name their owner. A visitor of a one-user site knows whose recipes these are,
     * so nothing needs saying.
     */
    showOwner: !sessionLoading && (user !== null || soleUser === null),
    /** The handle isn't known yet, because it comes from the session */
    loading: handle === null && sessionLoading,
  }
}
