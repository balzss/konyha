import { useTranslations } from 'use-intl'
import { Button } from '@/components/ui/button'

type StepActionsProps = {
  step: number
  total: number
  nextDisabled?: boolean
  busy?: boolean
  onBack: () => void
  onNext: () => void
  onSkip: () => void
}

/** The row under every step: Skip on the left, Back and Next on the right. The last step's Next is Finish. */
export function StepActions({
  step,
  total,
  nextDisabled = false,
  busy = false,
  onBack,
  onNext,
  onSkip,
}: StepActionsProps) {
  const t = useTranslations('Onboarding')

  return (
    <div className="flex items-center justify-between gap-2">
      <Button variant="ghost" onClick={onSkip} disabled={busy}>
        {t('skip')}
      </Button>
      <div className="flex gap-2">
        {step > 1 && (
          <Button variant="outline" onClick={onBack} disabled={busy}>
            {t('back')}
          </Button>
        )}
        <Button onClick={onNext} disabled={nextDisabled || busy}>
          {step === total ? t('finish') : t('next')}
        </Button>
      </div>
    </div>
  )
}
