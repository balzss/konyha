import { Link } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { FilePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DotBadge } from '@/components/feedback/DotBadge'
import { useHasRecipeDraft } from '@/features/recipes/hooks/use-has-recipe-draft'
import { useSession } from '@/app/providers/SessionProvider'

/** Desktop only. On mobile the bottom nav has its own tab. */
export function NewRecipeButton() {
  const tNav = useTranslations('Navigation')
  const { signedIn, loading } = useSession()
  const hasDraft = useHasRecipeDraft()

  if (!signedIn && !loading) return null

  // While the session is unknown the button only holds its space, so the content next to it doesn't resize
  return (
    <Button
      asChild
      className={`relative hidden font-bold sm:inline-flex ${loading ? 'pointer-events-none invisible' : ''}`}
      variant="secondary"
    >
      <Link to="/r/new" viewTransition aria-hidden={loading} tabIndex={loading ? -1 : undefined}>
        <FilePlus />
        <span>{tNav('new-recipe-button')}</span>
        {hasDraft && (
          <>
            <DotBadge className="-right-1 -top-1" />
            <span className="sr-only">{tNav('unsaved-draft')}</span>
          </>
        )}
      </Link>
    </Button>
  )
}
