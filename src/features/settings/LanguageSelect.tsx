import { useTranslations } from 'use-intl'
import { Label } from '@/components/ui/label'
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
import { useUpdateProfile } from './use-update-profile'

type Language = 'en' | 'hu'

/** The signed-in user's language. It saves as soon as it changes. */
export function LanguageSelect({ labelClassName }: { labelClassName?: string }) {
  const t = useTranslations('SettingsPage')
  const { user } = useSession()
  const { data: config } = useConfig()
  const updateProfile = useUpdateProfile()
  if (!user) return null

  const handleChange = (language: Language) => {
    updateProfile.mutate(
      { language },
      { onError: (error) => myToast({ message: getErrorMessage(error) }) }
    )
  }

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor="language-select" className={labelClassName}>
        {t('language')}
      </Label>
      <Select onValueChange={handleChange} value={user.language ?? config?.language ?? 'en'}>
        <SelectTrigger id="language-select" className="w-48">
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
