import { useTranslations } from 'use-intl'
import { BookPlus, Globe, Pencil, Timer, Trash2, Users } from 'lucide-react'
import { RelativeTime } from '@/components/feedback/RelativeTime'
import { IconButton } from '@/components/inputs/IconButton'
import { Card } from '@/components/ui/card'
import { RecipeGuestBadge } from '@/features/recipes/components/RecipeGuestBadge'
import { useFormatTotalTime } from '@/features/recipes/hooks/use-format-total-time'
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
  const tForm = useTranslations('FormView')
  const formatTotalTime = useFormatTotalTime()
  const { title, guestName, ingredients, instructions, notes, totalTime, allowPublic } =
    contribution
  const timeLabel = formatTotalTime(totalTime)

  return (
    <Card className="flex flex-col gap-3 p-3 sm:p-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold break-words">{title}</h2>
          <span className="shrink-0 pt-1 text-sm whitespace-nowrap text-muted-foreground">
            <RelativeTime date={contribution.createdAt} />
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <RecipeGuestBadge guestName={guestName} className="font-medium text-primary" />
          {allowPublic && (
            <p className="flex items-center gap-1 text-muted-foreground">
              <Globe className="size-4" aria-hidden />
              {t('allowPublic')}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {contribution.yield && (
            <div className="flex items-center gap-1">
              <Users size="1rem" aria-hidden /> {contribution.yield}
            </div>
          )}
          {timeLabel && (
            <div className="flex items-center gap-1 whitespace-nowrap">
              <Timer size="1rem" aria-hidden /> {timeLabel}
            </div>
          )}
        </div>
      </div>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">{tForm('ingredients')}</h3>
        {ingredients.map((group, index) => (
          <div key={index} className="flex flex-col gap-1">
            {group.label && <h4 className="text-sm font-semibold">{group.label}</h4>}
            <ul className="list-disc pl-5 text-sm">
              {group.items.map((item, i) => (
                <li key={i} className="break-words">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {instructions.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">{tForm('instructions')}</h3>
          <ol className="list-decimal pl-5 text-sm flex flex-col gap-1">
            {instructions.map((step, index) => (
              <li key={index} className="break-words whitespace-pre-wrap">
                {step}
              </li>
            ))}
          </ol>
        </section>
      )}

      {notes.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">{tForm('notes')}</h3>
          <ul className="list-disc pl-5 text-sm text-muted-foreground flex flex-col gap-1">
            {notes.map((note, index) => (
              <li key={index} className="break-words whitespace-pre-wrap">
                {note}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex justify-end gap-2">
        <IconButton
          variant="default"
          icon={<BookPlus />}
          tooltip={allowPublic ? t('publish') : t('saveAsPrivate')}
          onClick={onPublish}
          disabled={busy}
        />
        <IconButton
          variant="outline"
          icon={<Pencil />}
          tooltip={t('openInEditor')}
          onClick={onOpenInEditor}
          disabled={busy}
        />
        <IconButton icon={<Trash2 />} tooltip={t('reject')} onClick={onReject} disabled={busy} />
      </div>
    </Card>
  )
}
