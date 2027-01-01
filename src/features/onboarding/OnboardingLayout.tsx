import type { ReactNode } from 'react'
import { useTranslations } from 'use-intl'
import { cn } from '@/lib/utils'

type OnboardingLayoutProps = {
  step: number
  total: number
  title: string
  description: string
  children: ReactNode
}

/** The setup's page: the name, how far along it is, the step's heading, then the step itself. */
export function OnboardingLayout({
  step,
  total,
  title,
  description,
  children,
}: OnboardingLayoutProps) {
  const t = useTranslations('Onboarding')
  const label = t('stepOf', { step, total })

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <span className="text-xl font-bold">Konyha</span>
        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-label={label}
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={step}
            className="flex flex-1 gap-1"
          >
            {Array.from({ length: total }, (_, index) => (
              <span
                key={index}
                className={cn('h-1 flex-1 rounded-full', index < step ? 'bg-primary' : 'bg-muted')}
              />
            ))}
          </div>
          <span className="whitespace-nowrap text-sm text-muted-foreground">{label}</span>
        </div>
      </header>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </div>
      {children}
    </main>
  )
}

type StepCardProps = {
  children: ReactNode
  /** No inset, for content that draws its own rows edge to edge */
  flush?: boolean
}

/** The box a step's content sits in. */
export function StepCard({ children, flush = false }: StepCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-lg border',
        flush ? 'overflow-hidden' : 'gap-4 p-3 sm:p-4'
      )}
    >
      {children}
    </div>
  )
}
