import { FeatureSwitches } from '@/components/inputs/FeatureSwitches'
import { useSession } from '@/app/providers/SessionProvider'
import { StepActions } from './StepActions'
import type { StepProps } from './step-props'

export function FeaturesStep({ actions }: StepProps) {
  const { authMode } = useSession()

  return (
    <div className="flex flex-col gap-3 text-left">
      <FeatureSwitches authMode={authMode} />
      <StepActions {...actions} />
    </div>
  )
}
