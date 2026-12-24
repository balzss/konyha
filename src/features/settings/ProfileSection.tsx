import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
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
import { useHandleAvailability } from './use-handle-availability'
import { useUpdateProfile } from './use-update-profile'

type Language = 'en' | 'hu'

/** The signed-in user's handle, display name and language. */
export function ProfileSection() {
  const t = useTranslations('SettingsPage')
  const { user } = useSession()
  const { data: config } = useConfig()
  const updateProfile = useUpdateProfile()
  const [handle, setHandle] = useState(user?.handle ?? '')
  const [displayName, setDisplayName] = useState(user?.displayName ?? '')
  const status = useHandleAvailability(handle, user?.handle ?? '')

  if (!user) return null

  const nameChanged = displayName.trim() !== (user.displayName ?? '')
  const handleChanged = handle !== user.handle
  const canSave = (nameChanged || handleChanged) && (!handleChanged || status === 'available')

  const handleSave = () => {
    updateProfile.mutate(
      {
        ...(handleChanged && { handle }),
        ...(nameChanged && { displayName: displayName.trim() }),
      },
      {
        onSuccess: (me) => {
          setHandle(me.handle)
          setDisplayName(me.displayName ?? '')
          myToast({ message: t('profileSaved') })
        },
        onError: (error) =>
          myToast({ message: t('profileFailed', { message: getErrorMessage(error) }) }),
      }
    )
  }

  const handleLanguageChange = (language: Language) => {
    updateProfile.mutate(
      { language },
      { onError: (error) => myToast({ message: getErrorMessage(error) }) }
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>{t('profile')}</Label>
      <div className="flex flex-col gap-1">
        <Label htmlFor="profile-handle" className="text-sm text-muted-foreground">
          {t('handle')}
        </Label>
        <Input
          id="profile-handle"
          value={handle}
          onChange={(event) => setHandle(event.target.value.toLowerCase())}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={30}
          aria-describedby="profile-handle-hint"
          className="max-w-xs"
        />
        <p id="profile-handle-hint" className="text-sm text-muted-foreground" aria-live="polite">
          {t(`handle_${status}`, { handle: user.handle })}
        </p>
        {handleChanged && <p className="text-sm text-muted-foreground">{t('handleChangeNote')}</p>}
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="profile-display-name" className="text-sm text-muted-foreground">
          {t('displayName')}
        </Label>
        <Input
          id="profile-display-name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={100}
          className="max-w-xs"
        />
        <p className="text-sm text-muted-foreground">{t('displayNameHint')}</p>
      </div>
      <Button
        className="self-start"
        onClick={handleSave}
        disabled={!canSave || updateProfile.isPending}
      >
        {t('saveProfile')}
      </Button>
      <div className="flex flex-col gap-1">
        <Label className="text-sm text-muted-foreground">{t('language')}</Label>
        <Select
          onValueChange={handleLanguageChange}
          value={user.language ?? config?.language ?? 'en'}
        >
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="en">English</SelectItem>
            <SelectItem value="hu">Magyar</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
