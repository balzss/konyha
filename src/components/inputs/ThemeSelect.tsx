import { useTranslations } from 'use-intl'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useTheme, type Theme } from '@/app/providers/ThemeProvider'

/** The visitor's theme. It applies at once and is kept in this browser. */
export function ThemeSelect({ className = 'w-48' }: { className?: string }) {
  const t = useTranslations('SettingsPage')
  const { theme, setTheme } = useTheme()

  return (
    <Select onValueChange={(value) => setTheme(value as Theme)} value={theme}>
      <SelectTrigger id="theme-select" className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="dark">{t('dark')}</SelectItem>
        <SelectItem value="light">{t('light')}</SelectItem>
        <SelectItem value="system">{t('system')}</SelectItem>
      </SelectContent>
    </Select>
  )
}
