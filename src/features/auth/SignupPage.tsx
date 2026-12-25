import { useState, type FormEvent } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'use-intl'
import { LinkIcon, UserPlus } from 'lucide-react'
import { PageShell } from '@/app/layout/PageShell'
import { useSession } from '@/app/providers/SessionProvider'
import { EmptyState } from '@/components/layout/EmptyState'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { usePageTitle } from '@/hooks/use-page-title'
import { api } from '@/lib/api'
import { getErrorMessage } from '@/lib/utils'
import { NewPasswordFields, newPasswordProblem } from './NewPasswordFields'
import { useSignup } from './use-auth'

function SignupForm({ token, fixedEmail }: { token: string; fixedEmail: string | null }) {
  const t = useTranslations('Auth')
  const signup = useSignup(token)
  const [email, setEmail] = useState(fixedEmail ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    signup.mutate({ email, password })
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-xs flex-col gap-3 text-left">
      <div className="flex flex-col gap-1">
        <Label htmlFor="signup-email" className="text-sm text-muted-foreground">
          {t('email')}
        </Label>
        <Input
          id="signup-email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          readOnly={fixedEmail !== null}
          required
        />
        {fixedEmail === null && (
          <p className="text-sm text-muted-foreground">{t('signupEmailHint')}</p>
        )}
      </div>
      <NewPasswordFields
        idPrefix="signup"
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
      />
      {signup.isError && (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(signup.error)}
        </p>
      )}
      <Button
        type="submit"
        disabled={!email || newPasswordProblem(password, confirm) !== null || signup.isPending}
      >
        {t('createAccount')}
      </Button>
    </form>
  )
}

/** Where a signup link from the admin lands. The link may be tied to one email. */
export default function SignupPage() {
  const t = useTranslations('Auth')
  const { token = '' } = useParams()
  const { signedIn } = useSession()
  usePageTitle(t('signupTitle'))
  const { data, isPending } = useQuery({
    queryKey: ['signup-link', token],
    queryFn: () =>
      api<{ identity: string | null }>(`/api/auth/signup/${encodeURIComponent(token)}`),
    retry: false,
  })

  if (signedIn) return <Navigate to="/" replace />

  return (
    <PageShell>
      <PageLayout>
        {isPending ? (
          <Loader />
        ) : data ? (
          <EmptyState
            icon={UserPlus}
            title={t('signupTitle')}
            description={t('signupDescription')}
            action={<SignupForm token={token} fixedEmail={data.identity} />}
          />
        ) : (
          <EmptyState
            icon={LinkIcon}
            title={t('linkInvalidTitle')}
            description={t('linkInvalidDescription')}
          />
        )}
      </PageLayout>
    </PageShell>
  )
}
