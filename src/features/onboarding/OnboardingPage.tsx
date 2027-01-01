import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { useSession } from '@/app/providers/SessionProvider'
import { Loader } from '@/components/layout/Loader'
import { myToast } from '@/components/feedback/toast'
import { usePageTitle } from '@/hooks/use-page-title'
import { isClientMode } from '@/lib/client-mode'
import { getErrorMessage } from '@/lib/utils'
import { FeaturesStep } from './FeaturesStep'
import { LanguageStep } from './LanguageStep'
import { OnboardingLayout } from './OnboardingLayout'
import { ProfileStep } from './ProfileStep'
import { useCompleteOnboarding } from './use-complete-onboarding'

const STEPS = [
  { key: 'language', Step: LanguageStep },
  { key: 'profile', Step: ProfileStep },
  { key: 'features', Step: FeaturesStep },
] as const

/** The first-run setup: language, name and handle, then features. Every step can be skipped. */
export default function OnboardingPage() {
  const t = useTranslations('Onboarding')
  const navigate = useNavigate()
  const { user, loading } = useSession()
  const complete = useCompleteOnboarding()
  const [index, setIndex] = useState(0)
  usePageTitle(t('title'))

  if (loading) return <Loader />
  if (!user || user.onboardedAt !== null || isClientMode) return <Navigate to="/" replace />

  const { key, Step } = STEPS[index]
  const total = STEPS.length

  const finish = () =>
    complete.mutate(undefined, {
      onSuccess: () => navigate('/', { replace: true }),
      onError: (error) => myToast({ message: `${t('failed')} ${getErrorMessage(error)}` }),
    })

  return (
    <OnboardingLayout
      step={index + 1}
      total={total}
      title={t(`${key}Title`)}
      description={t(`${key}Description`)}
    >
      <Step
        actions={{
          step: index + 1,
          total,
          busy: complete.isPending,
          onBack: () => setIndex(index - 1),
          onNext: index === total - 1 ? finish : () => setIndex(index + 1),
          onSkip: finish,
        }}
      />
    </OnboardingLayout>
  )
}
