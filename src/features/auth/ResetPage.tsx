import { useState, type FormEvent } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useTranslations } from 'use-intl'
import { KeyRound } from 'lucide-react'
import { useSession } from '@/app/providers/SessionProvider'
import { Button } from '@/components/ui/button'
import { usePageTitle } from '@/hooks/use-page-title'
import { getErrorMessage } from '@/lib/utils'
import { AuthLayout } from './AuthLayout'
import { NewPasswordFields, newPasswordProblem } from './NewPasswordFields'
import { useResetPassword } from './use-auth'

function ResetForm({ token }: { token: string }) {
  const t = useTranslations('Auth')
  const reset = useResetPassword(token)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    reset.mutate(password)
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-3 text-left">
      <NewPasswordFields
        idPrefix="reset"
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
      />
      {reset.isError && (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(reset.error)}
        </p>
      )}
      <Button
        type="submit"
        disabled={newPasswordProblem(password, confirm) !== null || reset.isPending}
      >
        {t('savePassword')}
      </Button>
    </form>
  )
}

/** Where a reset link from the admin lands. The server checks the link when the form is sent. */
export default function ResetPage() {
  const t = useTranslations('Auth')
  const { token = '' } = useParams()
  const { signedIn } = useSession()
  usePageTitle(t('resetTitle'))

  if (signedIn) return <Navigate to="/" replace />

  return (
    <AuthLayout icon={KeyRound} title={t('resetTitle')} description={t('resetDescription')}>
      <ResetForm token={token} />
    </AuthLayout>
  )
}
