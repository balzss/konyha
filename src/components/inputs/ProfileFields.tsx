import { useTranslations } from 'use-intl'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getUserUrl } from '@/lib/urls'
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
  /** Inputs as wide as their container, for a page rather than a dialog */
  fullWidth?: boolean
  /** For a handle that starts empty and must be filled in: nothing is said about it until then */
  handlePlaceholder?: string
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
  fullWidth = false,
  handlePlaceholder,
}: ProfileFieldsProps) {
  const t = useTranslations('SettingsPage')
  const width = fullWidth ? undefined : 'max-w-xs'
  // The address people would open, so the hint shows what the handle makes of it
  const pageUrl = new URL(getUserUrl(handle || savedHandle), window.location.origin).href

  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor="profile-handle" className="text-sm text-muted-foreground">
          {t('handle')}
        </Label>
        <div className={width}>
          <Input
            id="profile-handle"
            value={handle}
            onChange={(event) => onHandleChange(event.target.value.toLowerCase())}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={30}
            placeholder={handlePlaceholder}
            aria-describedby="profile-handle-hint"
          />
        </div>
        <p
          id="profile-handle-hint"
          className="min-h-5 text-sm text-muted-foreground"
          aria-live="polite"
        >
          {handle === '' && handlePlaceholder !== undefined
            ? null
            : t(`handle_${status}`, { url: pageUrl })}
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
          className={width}
        />
        <p className="text-sm text-muted-foreground">{t('displayNameHint')}</p>
      </div>
    </>
  )
}
