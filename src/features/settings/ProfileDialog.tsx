import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { UserPen } from 'lucide-react'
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
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from '@/components/layout/ResponsiveDialog'
import { myToast } from '@/components/feedback/toast'
import { useSession } from '@/app/providers/SessionProvider'
import { ChangePasswordForm } from '@/features/auth/ChangePasswordForm'
import { useConfig } from '@/hooks/use-config'
import { getErrorMessage } from '@/lib/utils'
import { useHandleAvailability } from './use-handle-availability'
import { useUpdateProfile } from './use-update-profile'
import { isClientMode } from '@/lib/client-mode'

type Language = 'en' | 'hu'

/** The fields of the signed-in user's profile. Mounted when the dialog opens, so it starts from what is saved. */
function ProfileForm({ onSaved }: { onSaved: () => void }) {
  const t = useTranslations('SettingsPage')
  const { user, authMode } = useSession()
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
          onSaved()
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
    <div className="flex flex-col gap-3">
      {/* One person owns everything here, so there is no handle or name to show others */}
      {!isClientMode && (
        <>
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
            <p
              id="profile-handle-hint"
              className="text-sm text-muted-foreground"
              aria-live="polite"
            >
              {t(`handle_${status}`, { handle: user.handle })}
            </p>
            {handleChanged && (
              <p className="text-sm text-muted-foreground">{t('handleChangeNote')}</p>
            )}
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
        </>
      )}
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
      {authMode === 'local' && <ChangePasswordForm />}
    </div>
  )
}

/** A summary of the profile with a button that opens the form. */
export function ProfileDialog() {
  const t = useTranslations('SettingsPage')
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  if (!user) return null

  return (
    <>
      {!isClientMode && (
        <p className="text-sm text-muted-foreground">
          {user.displayName ? `${user.displayName} (@${user.handle})` : `@${user.handle}`}
        </p>
      )}
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogTrigger asChild>
          <Button variant="outline">
            <UserPen />
            {t(isClientMode ? 'language' : 'profileEdit')}
          </Button>
        </ResponsiveDialogTrigger>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t('profile')}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody>
            <ProfileForm onSaved={() => setOpen(false)} />
          </ResponsiveDialogBody>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  )
}
