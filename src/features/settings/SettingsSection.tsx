import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'

type SettingsSectionProps = {
  title: string
  children: ReactNode
}

/** A heading over a card whose rows are the settings of one group. */
export function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{title}</h2>
      <Card className="divide-y">{children}</Card>
    </section>
  )
}
