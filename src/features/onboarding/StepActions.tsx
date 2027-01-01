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

/** The step counter and the buttons under every step. The last step's Next is Finish. */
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
  const last = step === total

  return (
    <div className="mt-6 flex flex-col gap-3">
      <p className="text-center text-sm text-muted-foreground">{t('stepOf', { step, total })}</p>
      <div className="flex justify-center gap-2">
        {step > 1 && (
          <Button variant="outline" onClick={onBack} disabled={busy}>
            {t('back')}
          </Button>
        )}
        <Button onClick={onNext} disabled={nextDisabled || busy}>
          {last ? t('finish') : t('next')}
        </Button>
      </div>
      <Button variant="ghost" className="self-center" onClick={onSkip} disabled={busy}>
        {t('skip')}
      </Button>
    </div>
  )
}
