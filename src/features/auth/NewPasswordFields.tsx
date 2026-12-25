import { useTranslations } from 'use-intl'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@shared/auth'

/** What is wrong with a new password and its repeat, as a message key, or null when they're fine. */
export function newPasswordProblem(password: string, confirm: string) {
  if (password.length < MIN_PASSWORD_LENGTH) return 'passwordTooShort'
  if (password !== confirm) return 'passwordMismatch'
  return null
}

type NewPasswordFieldsProps = {
  idPrefix: string
  password: string
  confirm: string
  onPasswordChange: (value: string) => void
  onConfirmChange: (value: string) => void
}

/** A new password typed twice. The browser's password manager can fill both. */
export function NewPasswordFields({
  idPrefix,
  password,
  confirm,
  onPasswordChange,
  onConfirmChange,
}: NewPasswordFieldsProps) {
  const t = useTranslations('Auth')
  const problem = password && newPasswordProblem(password, confirm)
  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-password`} className="text-sm text-muted-foreground">
          {t('newPassword')}
        </Label>
        <Input
          id={`${idPrefix}-password`}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
          maxLength={MAX_PASSWORD_LENGTH}
          aria-describedby={`${idPrefix}-password-hint`}
          className="max-w-xs"
        />
        <p id={`${idPrefix}-password-hint`} className="text-sm text-muted-foreground">
          {t('passwordHint', { min: MIN_PASSWORD_LENGTH })}
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-confirm`} className="text-sm text-muted-foreground">
          {t('confirmPassword')}
        </Label>
        <Input
          id={`${idPrefix}-confirm`}
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => onConfirmChange(event.target.value)}
          maxLength={MAX_PASSWORD_LENGTH}
          className="max-w-xs"
        />
        {problem === 'passwordMismatch' && confirm && (
          <p className="text-sm text-destructive" role="alert">
            {t('passwordMismatch')}
          </p>
        )}
      </div>
    </>
  )
}
