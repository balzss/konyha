import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLocale, useTranslations } from 'use-intl'
import type { LucideIcon } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { isVisitorLanguage, useVisitorLanguage } from '@/hooks/use-visitor-language'

type AuthLayoutProps = {
  icon: LucideIcon
  title: string
  description?: string
  children?: ReactNode
}

/** The visitor's language, kept in this browser. Signing up saves the one shown to the new account. */
function LanguageSwitch() {
  const t = useTranslations('Auth')
  const locale = useLocale()
  const [, setLanguage] = useVisitorLanguage()

  return (
    <div className="absolute right-4 top-4">
      <Select
        value={locale}
        onValueChange={(value) => isVisitorLanguage(value) && setLanguage(value)}
      >
        <SelectTrigger aria-label={t('language')} className="w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="en">English</SelectItem>
          <SelectItem value="hu">Magyar</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}

/** A signed-out visitor's page: the name, a heading and the form, with no sidebar or top bar. */
export function AuthLayout({ icon: Icon, title, description, children }: AuthLayoutProps) {
  return (
    <main className="relative flex min-h-dvh w-full flex-col items-center justify-center gap-6 p-4">
      <LanguageSwitch />
      <Link
        to="/"
        className="text-2xl font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:rounded-md"
      >
        Konyha
      </Link>
      <div className="flex w-full max-w-sm flex-col items-center gap-3 text-center">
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
