import { useTranslations } from 'use-intl'
import { myToast } from '@/components/feedback/toast'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useSession } from '@/app/providers/SessionProvider'
import { getErrorMessage } from '@/lib/utils'
import { useUpdateProfile } from './use-update-profile'

/** Lets visitors send recipes to this user's page. They arrive in the inbox, never live. */
export function ContributionsSetting() {
  const t = useTranslations('SettingsPage')
  const { user } = useSession()
  const updateProfile = useUpdateProfile()

  return (
    <div className="flex items-start gap-2">
      <Checkbox
        id="accepts-contributions"
        className="mt-0.5"
        checked={user?.acceptsContributions === true}
        disabled={updateProfile.isPending}
        onCheckedChange={(checked) =>
          updateProfile.mutate(
            { acceptsContributions: checked === true },
            { onError: (error) => myToast({ message: getErrorMessage(error) }) }
          )
        }
      />
      <div className="flex flex-col gap-1">
        <Label htmlFor="accepts-contributions">{t('contributions')}</Label>
        <p className="text-sm text-muted-foreground">{t('contributionsIntro')}</p>
        <p className="text-sm text-muted-foreground">{t('contributionsNote')}</p>
      </div>
    </div>
  )
}
