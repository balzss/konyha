import type { ComponentProps } from 'react'
import type { StepActions } from './StepActions'

/** What the page gives each step: the props for the buttons under it. */
export type StepProps = { actions: ComponentProps<typeof StepActions> }
