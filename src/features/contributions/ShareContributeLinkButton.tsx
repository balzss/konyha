import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { Clipboard, Share, Share2 } from 'lucide-react'
import { useSession } from '@/app/providers/SessionProvider'
import { myToast } from '@/components/feedback/toast'
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from '@/components/layout/ResponsiveDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { getContributeUrl } from '@/lib/urls'

/** Opens a dialog with the link to the signed-in user's contribution form, to copy or share. */
export function ShareContributeLinkButton() {
  const t = useTranslations('Contributions')
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  if (!user) return null

  const url = `${window.location.origin}${getContributeUrl(user.handle)}`
  const canShare = typeof navigator !== 'undefined' && !!navigator.share

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      myToast({ message: t('linkCopied') })
      setOpen(false)
    } catch {
      myToast({ message: t('linkCopyFailed') })
    }
  }

  const handleShare = () =>
    navigator
      .share({ title: t('shareTitle'), text: t('shareText'), url })
      .then(() => setOpen(false))
      .catch((error) => {
        // Dismissing the share sheet rejects with AbortError, which isn't a failure.
        if (error?.name !== 'AbortError') console.error('Error sharing:', error)
      })

  return (
    <ResponsiveDialog open={open} onOpenChange={setOpen}>
      <ResponsiveDialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Share2 />
          {t('shareLink')}
        </Button>
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent
        className="gap-4"
        // Autofocusing the input makes iOS zoom the page, which pushes the fixed dialog partly off screen.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{t('shareDialogTitle')}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>{t('shareDialogDescription')}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody className="flex flex-col gap-4">
          <Input
            defaultValue={url}
            readOnly
            inputMode="none"
            aria-label={t('shareLink')}
            className="min-w-0 truncate text-base sm:text-sm selection:bg-primary selection:text-black focus-visible:ring-0"
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end sm:gap-3">
            <Button variant="outline" onClick={handleCopy}>
              <Clipboard />
              {t('copyLink')}
            </Button>
            {canShare && (
              <Button variant="outline" onClick={handleShare}>
                <Share />
                {t('shareViaDevice')}
              </Button>
            )}
          </div>
        </ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
