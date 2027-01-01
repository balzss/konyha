import { useTranslations } from 'use-intl'
import { myToast } from '@/components/feedback/toast'
import { useSession } from '@/app/providers/SessionProvider'
import { useConfig } from '@/hooks/use-config'
import { useUpdateProfile } from '@/hooks/use-update-profile'
import { getErrorMessage } from '@/lib/utils'
import { StepCard } from './OnboardingLayout'
import { StepActions } from './StepActions'
import type { StepProps } from './step-props'

type Language = 'en' | 'hu'

// Each language is named in itself, so someone can find theirs whatever the page currently says
const LANGUAGES: { value: Language; name: string }[] = [
  { value: 'en', name: 'English' },
  { value: 'hu', name: 'Magyar' },
]

/** The two languages as large options. Choosing one saves it, and the page switches at once. */
export function LanguageStep({ actions }: StepProps) {
  const t = useTranslations('Onboarding')
  const { user } = useSession()
  const { data: config } = useConfig()
  const updateProfile = useUpdateProfile()
  const current = user?.language ?? config?.language ?? 'en'

  const handleChange = (language: Language) =>
    updateProfile.mutate(
      { language },
      { onError: (error) => myToast({ message: getErrorMessage(error) }) }
    )

  return (
    <>
      <StepCard>
        <div role="radiogroup" aria-label={t('languageGroup')} className="grid grid-cols-2 gap-3">
          {LANGUAGES.map(({ value, name }) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="language"
                value={value}
                checked={current === value}
                onChange={() => handleChange(value)}
                className="peer sr-only"
              />
              <span className="flex h-16 items-center justify-center rounded-lg border text-lg font-semibold transition-colors hover:bg-accent peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background">
                {name}
              </span>
            </label>
          ))}
        </div>
      </StepCard>
      <StepActions {...actions} />
    </>
  )
}
