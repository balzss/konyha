import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { ProfileFields } from '@/components/inputs/ProfileFields'
import { myToast } from '@/components/feedback/toast'
import { useSession } from '@/app/providers/SessionProvider'
import { useHandleAvailability } from '@/hooks/use-handle-availability'
import { useUpdateProfile } from '@/hooks/use-update-profile'
import { getErrorMessage } from '@/lib/utils'
import { StepCard } from './OnboardingLayout'
import { StepActions } from './StepActions'
import type { StepProps } from './step-props'

/** The display name and handle. Next saves what changed, and a taken handle blocks it. */
export function ProfileStep({ actions }: StepProps) {
  const t = useTranslations('SettingsPage')
  const tOnboarding = useTranslations('Onboarding')
  const { user } = useSession()
  const updateProfile = useUpdateProfile()
  // Starts empty: the generated handle is what an empty field keeps, not something to edit
  const [handle, setHandle] = useState('')
  const [displayName, setDisplayName] = useState(user?.displayName ?? '')
  const status = useHandleAvailability(handle || (user?.handle ?? ''), user?.handle ?? '')

  if (!user) return null

  const nameChanged = displayName.trim() !== (user.displayName ?? '')
  const handleChanged = handle !== '' && handle !== user.handle

  const handleNext = () => {
    if (!nameChanged && !handleChanged) return actions.onNext()
    updateProfile.mutate(
      {
        ...(handleChanged && { handle }),
        ...(nameChanged && { displayName: displayName.trim() }),
      },
      {
        onSuccess: actions.onNext,
        onError: (error) =>
          myToast({ message: t('profileFailed', { message: getErrorMessage(error) }) }),
      }
    )
  }

  return (
    <>
      <StepCard>
        <ProfileFields
          handle={handle}
          displayName={displayName}
          savedHandle={user.handle}
          hideChangeNote
          status={status}
          onHandleChange={setHandle}
          onDisplayNameChange={setDisplayName}
          fullWidth
          handlePlaceholder={tOnboarding('handlePlaceholder')}
        />
      </StepCard>
      <StepActions
        {...actions}
        onNext={handleNext}
        nextDisabled={handleChanged && status !== 'available'}
        busy={actions.busy || updateProfile.isPending}
      />
    </>
  )
}
