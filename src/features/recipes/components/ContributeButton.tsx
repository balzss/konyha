import { Link } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { HandHeart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOwnerProfile } from '@/hooks/use-owner-profile'
import { usePageOwner } from '@/hooks/use-page-owner'
import { contributeVisibility } from '@/lib/contribute'
import { getContributeUrl } from '@/lib/urls'

/** Desktop only. On mobile the sidebar has a link. Shown on another user's page that takes recipes. */
export function ContributeButton() {
  const tNav = useTranslations('Navigation')
  const { handle, isOwn, loading } = usePageOwner()
  const { profile } = useOwnerProfile(isOwn ? null : handle)
  const visibility = contributeVisibility({
    handle,
    isOwn,
    loading,
    acceptsContributions: profile?.acceptsContributions,
  })
  if (visibility === 'hide' || !handle) return null

  // While the session is unknown the button only holds its space, so the content next to it doesn't resize
  const holding = visibility === 'hold'
  return (
    <Button
      asChild
      variant="outline"
      className={`hidden sm:inline-flex ${holding ? 'pointer-events-none invisible' : ''}`}
    >
      <Link to={getContributeUrl(handle)} aria-hidden={holding} tabIndex={holding ? -1 : undefined}>
        <HandHeart />
        <span>{tNav('contribute')}</span>
      </Link>
    </Button>
  )
}
