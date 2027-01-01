import { useTranslations } from 'use-intl'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { myToast } from '@/components/feedback/toast'
import { useSession } from '@/app/providers/SessionProvider'
import { useConfig } from '@/hooks/use-config'
import { getErrorMessage } from '@/lib/utils'
import { useUpdateProfile } from '@/hooks/use-update-profile'

type Language = 'en' | 'hu'

/** The signed-in user's language. It saves as soon as it changes. */
type LanguageSelectProps = {
  className?: string
  /** Confirm each change with a toast. Off where the page switching language is confirmation enough. */
  notify?: boolean
}

export function LanguageSelect({ className = 'w-48', notify = true }: LanguageSelectProps) {
  const t = useTranslations('SettingsPage')
  const { user } = useSession()
  const { data: config } = useConfig()
  const updateProfile = useUpdateProfile()
  if (!user) return null

  const handleChange = (language: Language) => {
    updateProfile.mutate(
      { language },
      {
        onSuccess: () => notify && myToast({ message: t('languageSaved') }),
        onError: (error) => myToast({ message: getErrorMessage(error) }),
      }
    )
  }

  return (
    <Select onValueChange={handleChange} value={user.language ?? config?.language ?? 'en'}>
      <SelectTrigger id="language-select" className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="en">English</SelectItem>
        <SelectItem value="hu">Magyar</SelectItem>
      </SelectContent>
    </Select>
  )
}
