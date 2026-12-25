import { useOwnerProfile } from '@/hooks/use-owner-profile'
import { usePageOwner } from '@/hooks/use-page-owner'

/** Names the person whose recipes the page shows, unless it is the signed-in user's own page. */
export function OwnerHeading() {
  const { handle, isOwn } = usePageOwner()
  const { profile } = useOwnerProfile(handle)
  if (!handle || isOwn || !profile) return null
  return (
    <h1 className="mx-auto w-full max-w-7xl px-3 pt-3 text-2xl font-bold">
      {profile.displayName || profile.handle}
    </h1>
  )
}
