import { useTranslations } from 'use-intl'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { HandleStatus } from '@/hooks/use-handle-availability'

type ProfileFieldsProps = {
  handle: string
  displayName: string
  /** The handle the user has saved, for the availability hint and the change note */
  savedHandle: string
  status: HandleStatus
  onHandleChange: (handle: string) => void
  onDisplayNameChange: (displayName: string) => void
  /** For a new account, which has no links to break */
  hideChangeNote?: boolean
}

/** The handle and display name inputs, with the handle's availability. The caller holds the values. */
export function ProfileFields({
  handle,
  displayName,
  savedHandle,
  status,
  onHandleChange,
  onDisplayNameChange,
  hideChangeNote = false,
}: ProfileFieldsProps) {
  const t = useTranslations('SettingsPage')

  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor="profile-handle" className="text-sm text-muted-foreground">
          {t('handle')}
        </Label>
        <Input
          id="profile-handle"
          value={handle}
          onChange={(event) => onHandleChange(event.target.value.toLowerCase())}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={30}
          aria-describedby="profile-handle-hint"
          className="max-w-xs"
        />
        <p id="profile-handle-hint" className="text-sm text-muted-foreground" aria-live="polite">
          {t(`handle_${status}`, { handle: savedHandle })}
        </p>
        {!hideChangeNote && handle !== savedHandle && (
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
          onChange={(event) => onDisplayNameChange(event.target.value)}
          maxLength={100}
          className="max-w-xs"
        />
        <p className="text-sm text-muted-foreground">{t('displayNameHint')}</p>
      </div>
    </>
  )
}
