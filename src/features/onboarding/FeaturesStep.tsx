import { FeatureSwitches } from '@/components/inputs/FeatureSwitches'
import { useSession } from '@/app/providers/SessionProvider'
import { StepCard } from './OnboardingLayout'
import { StepActions } from './StepActions'
import type { StepProps } from './step-props'

export function FeaturesStep({ actions }: StepProps) {
  const { authMode } = useSession()

  return (
    <>
      <StepCard flush>
        <FeatureSwitches authMode={authMode} compact />
      </StepCard>
      <StepActions {...actions} />
    </>
  )
}
