import { LanguageSelect } from '@/components/inputs/LanguageSelect'
import { StepActions } from './StepActions'
import type { StepProps } from './step-props'

export function LanguageStep({ actions }: StepProps) {
  return (
    <div className="flex flex-col items-center">
      <LanguageSelect />
      <StepActions {...actions} />
    </div>
  )
}
