import { useId } from 'react'
import { useLocale, useTranslations } from 'use-intl'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { myToast } from '@/components/feedback/toast'
import { copyToClipboard } from '@/lib/copy-to-clipboard'

export const linkUrl = (path: string) => `${window.location.origin}${path}`

/** Copies text and says how it went. Shared by the link rows and the copy-all button. */
export function useCopy() {
  const t = useTranslations('UsersDialog')
  return async (text: string) => {
    try {
      await copyToClipboard(text)
      myToast({ message: t('copied') })
    } catch {
      myToast({ message: t('copyFailed') })
    }
  }
}

/**
 * A link the admin just made, with a button to copy it. It is shown once and can't be looked up
 * later. `email` is who the link is for: null when they pick their own, left out for a link that
 * isn't about an email (reset).
 */
export function LinkResult({
  title,
  path,
  expiresAt,
  email,
}: {
  title?: string
  path: string
  expiresAt: string
  email?: string | null
}) {
  const t = useTranslations('UsersDialog')
  const locale = useLocale()
  const copy = useCopy()
  const inputId = useId()

  return (
    <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-3 sm:p-4" role="status">
      {title && <p className="font-bold">{title}</p>}
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm">
        {email !== undefined && (
          <>
            <dt className="text-muted-foreground">{t('linkFor')}</dt>
            <dd className="min-w-0 break-all">{email ?? t('linkForAnyone')}</dd>
          </>
        )}
        <dt>
          <Label htmlFor={inputId} className="font-normal text-muted-foreground">
            {t('linkUrl')}
          </Label>
        </dt>
        <dd className="flex min-w-0 gap-2">
          <Input
            id={inputId}
            readOnly
            value={linkUrl(path)}
            onFocus={(event) => event.target.select()}
            className="min-w-0"
          />
          <Button variant="outline" onClick={() => copy(linkUrl(path))}>
            <Copy />
            {t('copy')}
          </Button>
        </dd>
        <dt className="text-muted-foreground">{t('linkExpires')}</dt>
        <dd>{new Date(expiresAt).toLocaleDateString(locale)}</dd>
      </dl>
      <p className="text-sm text-muted-foreground">{t('linkNote')}</p>
    </div>
  )
}
