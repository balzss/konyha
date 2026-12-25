import { useState, type FormEvent } from 'react'
import { useTranslations } from 'use-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getErrorMessage } from '@/lib/utils'
import { useLogin } from './use-auth'

/** Email and password. A successful login reloads the session, and the page then redirects. */
export function LoginForm() {
  const t = useTranslations('Auth')
  const login = useLogin()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    login.mutate({ email, password })
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-xs flex-col gap-3 text-left">
      <div className="flex flex-col gap-1">
        <Label htmlFor="login-email" className="text-sm text-muted-foreground">
          {t('email')}
        </Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="login-password" className="text-sm text-muted-foreground">
          {t('password')}
        </Label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </div>
      {login.isError && (
        <p className="text-sm text-destructive" role="alert">
          {getErrorMessage(login.error)}
        </p>
      )}
      <Button type="submit" disabled={login.isPending}>
        {t('signIn')}
      </Button>
    </form>
  )
}
