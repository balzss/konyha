import type { ReactNode } from 'react'

/** A form's error line. It is always there, so an error appearing doesn't move what is below it. */
export function FieldError({ children }: { children?: ReactNode }) {
  return (
    <p role="alert" className="min-h-5 text-sm text-destructive">
      {children}
    </p>
  )
}
