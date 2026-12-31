import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'

type SettingsRowProps = {
  label: string
  /** What the setting is or its current value. A string, or lines of markup. */
  description?: ReactNode
  /** The id of the control, so the label names it */
  htmlFor?: string
  /** The control: a select, a button or a dialog trigger */
  children?: ReactNode
}

/** One setting: its name and current state on the left, the control on the right. */
export function SettingsRow({ label, description, htmlFor, children }: SettingsRowProps) {
  return (
    <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </Label>
        {description && <div className="text-sm text-muted-foreground">{description}</div>}
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  )
}
