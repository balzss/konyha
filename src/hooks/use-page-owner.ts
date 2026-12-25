import { createContext, useContext } from 'react'
import { useParams } from 'react-router-dom'
import { useSession } from '@/app/providers/SessionProvider'

/** Set by a page whose owner isn't in its URL, such as a recipe page. */
export const PageOwnerContext = createContext<string | undefined>(undefined)

/**
 * Whose recipes the page shows: the handle in the URL (/u/:handle), else the one `PageShell` was
 * given, else the signed-in user. Without any of them (a visitor on a page with no owner) the
 * handle is null and the server picks the site's only user.
 */
export function usePageOwner() {
  const { handle: urlHandle } = useParams()
  const contextHandle = useContext(PageOwnerContext)
  const { user, loading: sessionLoading } = useSession()

  const handle = urlHandle ?? contextHandle ?? user?.handle ?? null
  return {
    handle,
    /** True when the signed-in user is looking at their own page */
    isOwn: handle !== null && handle === user?.handle,
    /** The handle isn't known yet, because it comes from the session */
    loading: handle === null && sessionLoading,
  }
}
