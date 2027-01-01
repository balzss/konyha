import { useTranslations } from 'use-intl'
import { LanguageSelect } from '@/components/inputs/LanguageSelect'
import { ThemeSelect } from '@/components/inputs/ThemeSelect'
import { Label } from '@/components/ui/label'
import { StepCard } from './OnboardingLayout'
import { StepActions } from './StepActions'
import type { StepProps } from './step-props'

export function LanguageStep({ actions }: StepProps) {
  const t = useTranslations('Onboarding')

  return (
    <>
      <StepCard>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="language-select" className="text-sm text-muted-foreground">
              {t('languageGroup')}
            </Label>
            <LanguageSelect className="w-full" notify={false} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="theme-select" className="text-sm text-muted-foreground">
              {t('themeGroup')}
            </Label>
            <ThemeSelect className="w-full" />
          </div>
        </div>
      </StepCard>
      <StepActions {...actions} />
    </>
  )
}
