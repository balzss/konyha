import { useTranslations } from 'use-intl'
import { Check, Lock, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { Contribution } from '@shared/types'

type ContributionCardProps = {
  contribution: Contribution
  busy: boolean
  onPublish: () => void
  onOpenInEditor: () => void
  onReject: () => void
}

/**
 * One submission, read-only. Everything a guest typed is shown as plain text, so nothing they
 * send can render as markup.
 */
export function ContributionCard({
  contribution,
  busy,
  onPublish,
  onOpenInEditor,
  onReject,
}: ContributionCardProps) {
  const t = useTranslations('Contributions')
  const { title, guestName, ingredients, instructions, notes, totalTime, keepPrivate } =
    contribution
  const details = [contribution.yield, totalTime].filter(Boolean).join(' · ')

  return (
    <Card className="flex flex-col gap-3 p-3 sm:p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold break-words">{title}</h2>
        <p className="text-sm text-muted-foreground">{t('from', { name: guestName })}</p>
        {details && <p className="text-sm text-muted-foreground">{details}</p>}
        {keepPrivate && (
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <Lock className="size-4" aria-hidden />
            {t('keepPrivate')}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {ingredients.map((group, index) => (
          <div key={index} className="flex flex-col gap-1">
            {group.label && <h3 className="text-sm font-semibold">{group.label}</h3>}
            <ul className="list-disc pl-5 text-sm">
              {group.items.map((item, i) => (
                <li key={i} className="break-words">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {instructions.length > 0 && (
        <ol className="list-decimal pl-5 text-sm flex flex-col gap-1">
          {instructions.map((step, index) => (
            <li key={index} className="break-words whitespace-pre-wrap">
              {step}
            </li>
          ))}
        </ol>
      )}

      {notes.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-muted-foreground flex flex-col gap-1">
          {notes.map((note, index) => (
            <li key={index} className="break-words whitespace-pre-wrap">
              {note}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <Button onClick={onPublish} disabled={busy}>
          {keepPrivate ? <Lock /> : <Check />}
          {keepPrivate ? t('saveAsPrivate') : t('publish')}
        </Button>
        <Button variant="outline" onClick={onOpenInEditor} disabled={busy}>
          <Pencil />
          {t('openInEditor')}
        </Button>
        <Button variant="ghost" onClick={onReject} disabled={busy}>
          <Trash2 />
          {t('reject')}
        </Button>
      </div>
    </Card>
  )
}
