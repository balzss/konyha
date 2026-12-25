import { useOwnerProfile } from '@/hooks/use-owner-profile'
import { usePageOwner } from '@/hooks/use-page-owner'

/**
 * Names the person whose recipes the page shows, unless it is the signed-in user's own page. Only
 * on phones: elsewhere the sidebar's Recipes entry carries the name.
 */
export function OwnerHeading() {
  const { handle, isOwn, showOwner } = usePageOwner()
  const { profile } = useOwnerProfile(handle)
  if (!showOwner || !handle || isOwn || !profile) return null
  return (
    <h1 className="mx-auto w-full max-w-7xl px-3 pt-3 text-2xl font-bold sm:hidden">
      {profile.displayName || profile.handle}
    </h1>
  )
}
