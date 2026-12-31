import { useState } from 'react'
import { useTranslations } from 'use-intl'
import { UserPen } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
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
import { getErrorMessage } from '@/lib/utils'
import { SettingsRow } from './SettingsRow'
import { useHandleAvailability } from './use-handle-availability'
import { useUpdateProfile } from './use-update-profile'

/** The fields of the signed-in user's profile. Mounted when the dialog opens, so it starts from what is saved. */
function ProfileForm({ onSaved }: { onSaved: () => void }) {
  const t = useTranslations('SettingsPage')
  const { user } = useSession()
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

  return (
    <div className="flex flex-col gap-3">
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
    </div>
  )
}

/** The profile's current values with a button that opens the form. */
export function ProfileDialog() {
  const t = useTranslations('SettingsPage')
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  if (!user) return null

  return (
    <SettingsRow
      label={t('profile')}
      description={
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt>{t('displayName')}</dt>
          <dd className="text-foreground">{user.displayName || t('notSet')}</dd>
          <dt>{t('handle')}</dt>
          <dd className="text-foreground">@{user.handle}</dd>
        </dl>
      }
    >
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogTrigger asChild>
          <Button variant="outline">
            <UserPen />
            {t('profileEdit')}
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
    </SettingsRow>
  )
}
