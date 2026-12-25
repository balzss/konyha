import { useLocale, useTranslations } from 'use-intl'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { myToast } from '@/components/feedback/toast'

/** A link the admin just made, with a button to copy it. It is shown once and can't be looked up later. */
export function LinkResult({
  title,
  path,
  expiresAt,
}: {
  title: string
  path: string
  expiresAt: string
}) {
  const t = useTranslations('UsersDialog')
  const locale = useLocale()
  const url = `${window.location.origin}${path}`

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      myToast({ message: t('copied') })
    } catch {
      myToast({ message: t('copyFailed') })
    }
  }

  return (
    <div className="flex flex-col gap-1 rounded-lg border p-3 sm:p-4" role="status">
      <Label htmlFor="created-link" className="font-bold">
        {title}
      </Label>
      <div className="flex gap-2">
        <Input
          id="created-link"
          readOnly
          value={url}
          onFocus={(event) => event.target.select()}
          className="min-w-0"
        />
        <Button variant="outline" onClick={handleCopy}>
          <Copy />
          {t('copy')}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('linkNote', { date: new Date(expiresAt).toLocaleDateString(locale) })}
      </p>
    </div>
  )
}
