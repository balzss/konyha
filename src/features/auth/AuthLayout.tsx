import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'

type AuthLayoutProps = {
  icon: LucideIcon
  title: string
  description?: string
  children?: ReactNode
  /** Room for content that needs more than a form's width */
  wide?: boolean
}

/** A signed-out visitor's page: the name, a heading and the form, with no sidebar or top bar. */
export function AuthLayout({ icon: Icon, title, description, children, wide }: AuthLayoutProps) {
  return (
    <main className="flex min-h-dvh w-full flex-col items-center justify-center gap-6 p-4">
      <Link
        to="/"
        className="text-2xl font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:rounded-md"
      >
        Konyha
      </Link>
      <div
        className={`flex w-full ${wide ? 'max-w-xl' : 'max-w-sm'} flex-col items-center gap-3 text-center`}
      >
        <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
        {children && <div className="mt-3 w-full">{children}</div>}
      </div>
    </main>
  )
}
