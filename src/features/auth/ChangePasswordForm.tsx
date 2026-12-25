import { useState, type FormEvent } from 'react'
import { useTranslations } from 'use-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { myToast } from '@/components/feedback/toast'
import { getErrorMessage } from '@/lib/utils'
import { MAX_PASSWORD_LENGTH } from '@shared/auth'
import { NewPasswordFields, newPasswordProblem } from './NewPasswordFields'
import { useChangePassword } from './use-auth'

/** Local accounts only. Changing the password signs out the user's other devices. */
export function ChangePasswordForm() {
  const t = useTranslations('Auth')
  const changePassword = useChangePassword()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    changePassword.mutate(
      { current, password },
      {
        onSuccess: () => {
          setCurrent('')
          setPassword('')
          setConfirm('')
          myToast({ message: t('passwordChanged') })
        },
      }
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <Label>{t('changePassword')}</Label>
      <div className="flex flex-col gap-1">
        <Label htmlFor="change-current" className="text-sm text-muted-foreground">
          {t('currentPassword')}
        </Label>
        <Input
          id="change-current"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
          maxLength={MAX_PASSWORD_LENGTH}
          className="max-w-xs"
        />
      </div>
      <NewPasswordFields
        idPrefix="change"
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
      />
      <p className="text-sm text-muted-foreground">{t('changePasswordNote')}</p>
      {changePassword.isError && (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(changePassword.error)}
        </p>
      )}
      <Button
        type="submit"
        className="self-start"
        disabled={
          !current || newPasswordProblem(password, confirm) !== null || changePassword.isPending
        }
      >
        {t('savePassword')}
      </Button>
    </form>
  )
}
