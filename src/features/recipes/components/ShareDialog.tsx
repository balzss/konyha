import { useEffect, useRef, useState } from 'react'
import { Clipboard, Share } from 'lucide-react'
import { useTranslations } from 'use-intl'
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from '@/components/layout/ResponsiveDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useFormatTotalTime } from '@/features/recipes/hooks/use-format-total-time'
import { RecipeImagePreview } from './RecipeImagePreview'
import { recipeToText } from '@shared/recipe-text'
import type { Recipe } from '@shared/types'
import { myToast } from '@/components/feedback/toast'
import { isClientMode } from '@/lib/client-mode'

type ShareDialogProps = {
  trigger: React.ReactNode
  recipe: Recipe
  /** The link to the recipe page. The other link formats are built from it. */
  recipeUrl: string
}

const FORMATS = [
  { id: 'page', suffix: '' },
  { id: 'text', suffix: null },
  { id: 'image', suffix: null },
  { id: 'txt', suffix: '.txt' },
  { id: 'json', suffix: '.json' },
  { id: 'markdown', suffix: '.md' },
] as const

type FormatId = (typeof FORMATS)[number]['id']

// The links need a server, so the client build offers only what it can make itself.
const OFFERED_FORMATS = isClientMode
  ? FORMATS.filter((f) => f.id === 'text' || f.id === 'image')
  : FORMATS

// The share link is always the /r/<id> page; the other links add a suffix to its path.
function withSuffix(pageUrl: string, suffix: string) {
  const url = new URL(pageUrl)
  url.pathname += suffix
  return url.toString()
}

async function renderRecipeImage(card: HTMLElement) {
  // Loaded on demand, since most visitors never export an image.
  const { toBlob } = await import('html-to-image')
  const blob = await toBlob(card, { pixelRatio: 2 })
  if (!blob) throw new Error('The recipe image could not be rendered')
  return blob
}

export function ShareDialog({ trigger, recipe, recipeUrl: pageUrl }: ShareDialogProps) {
  const t = useTranslations('ShareDialog')
  const tRecipe = useTranslations('RecipeView')
  const formatTotalTime = useFormatTotalTime()
  const [open, setOpen] = useState(false)
  const [format, setFormat] = useState<FormatId>(isClientMode ? 'text' : 'page')
  const [busy, setBusy] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  // The rendered PNG. Until it is ready the preview shows the card it is rendered from.
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null)
  const { title } = recipe

  useEffect(() => {
    if (!open || format !== 'image' || !cardRef.current) return
    let cancelled = false
    let url: string | undefined
    renderRecipeImage(cardRef.current)
      .then((blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setImage({ blob, url })
      })
      .catch((error) => console.error('Error rendering image:', error))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
      setImage(null)
    }
  }, [open, format, recipe])

  // The text format shares the recipe itself, the others share a link to it.
  const suffix = FORMATS.find((f) => f.id === format)!.suffix
  const value =
    suffix === null
      ? recipeToText(
          recipe,
          { ingredients: tRecipe('ingredients'), instructions: tRecipe('instructions') },
          formatTotalTime(recipe.totalTime)
        )
      : withSuffix(pageUrl, suffix)

  const handleCopyImage = () => {
    if (!cardRef.current) return
    setBusy(true)
    // The clipboard write starts now and may get the image later, since Safari only allows
    // writing inside the click and the rendering can still be running.
    const blob = image?.blob ?? renderRecipeImage(cardRef.current)
    navigator.clipboard
      .write([new ClipboardItem({ 'image/png': blob })])
      .then(() => {
        myToast({ message: t('imageCopied') })
        setOpen(false)
      })
      .catch((error) => {
        console.error('Error copying image:', error)
        myToast({ message: t('imageFailed') })
      })
      .finally(() => setBusy(false))
  }

  const handleCopy = () => {
    if (format === 'image') return handleCopyImage()
    myToast({ message: t(format === 'text' ? 'textCopied' : 'urlCopied') })
    navigator.clipboard.writeText(value)
    setOpen(false)
  }

  const canShare =
    typeof navigator !== 'undefined' &&
    !!navigator.share &&
    (format !== 'image' ||
      !!navigator.canShare?.({ files: [new File([], 'recipe.png', { type: 'image/png' })] }))

  const handleShareImage = () => {
    if (!cardRef.current) return
    setBusy(true)
    Promise.resolve(image?.blob ?? renderRecipeImage(cardRef.current))
      .then((blob) =>
        navigator.share({
          title,
          files: [new File([blob], `${title}.png`, { type: 'image/png' })],
        })
      )
      .then(() => setOpen(false))
      .catch((error) => {
        if (error?.name === 'AbortError') return
        console.error('Error sharing image:', error)
        myToast({ message: t('imageFailed') })
      })
      .finally(() => setBusy(false))
  }

  const handleShare = () => {
    if (format === 'image') return handleShareImage()
    navigator
      .share(format === 'text' ? { title, text: value } : { title, url: value })
      .then(() => setOpen(false))
      .catch((error) => {
        // Dismissing the share sheet rejects with AbortError, which isn't a failure.
        if (error?.name !== 'AbortError') console.error('Error sharing:', error)
      })
  }

  const content = (
    <>
      <Select value={format} onValueChange={(next) => setFormat(next as FormatId)}>
        <SelectTrigger aria-label={t('format')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OFFERED_FORMATS.map((f) => (
            <SelectItem key={f.id} value={f.id}>
              {t(`format_${f.id}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {format === 'image' ? (
        <RecipeImagePreview recipe={recipe} cardRef={cardRef} imageUrl={image?.url} />
      ) : format === 'text' ? (
        <Textarea
          value={value}
          readOnly
          inputMode="none"
          rows={10}
          className="min-w-0 text-base sm:text-sm focus-visible:ring-0"
        />
      ) : (
        <Input
          key={value}
          defaultValue={value}
          readOnly
          inputMode="none"
          className="min-w-0 truncate text-base sm:text-sm selection:bg-primary selection:text-black focus-visible:ring-0"
        />
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end sm:gap-3">
        <Button variant="outline" onClick={handleCopy} disabled={busy}>
          <Clipboard />
          {t(format === 'text' ? 'copyText' : format === 'image' ? 'copyImage' : 'copy')}
        </Button>
        {canShare && (
          <Button onClick={handleShare} variant="outline" disabled={busy}>
            <Share />
            {t('shareViaDevice')}
          </Button>
        )}
      </div>
    </>
  )

  return (
    <ResponsiveDialog open={open} onOpenChange={setOpen}>
      <ResponsiveDialogTrigger asChild>{trigger}</ResponsiveDialogTrigger>
      <ResponsiveDialogContent
        className="gap-4"
        // The title already names the recipe, so there is no description to point to.
        aria-describedby={undefined}
        // Autofocusing the input makes iOS zoom the page, which pushes the fixed dialog partly off screen.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{t('title', { title })}</ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody className="flex flex-col gap-4">{content}</ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
