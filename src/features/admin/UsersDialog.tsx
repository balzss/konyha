import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useLocale, useTranslations } from 'use-intl'
import { KeyRound, UserPlus, Users } from 'lucide-react'
import { useSession } from '@/app/providers/SessionProvider'
import { myToast } from '@/components/feedback/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader } from '@/components/layout/Loader'
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from '@/components/layout/ResponsiveDialog'
import { getErrorMessage } from '@/lib/utils'
import { getUserUrl } from '@/lib/urls'
import { LinkResult } from './LinkResult'
import { useAdminUsers } from './use-admin-users'
import { useCreateResetLink, useCreateSignupLink, type CreatedLink } from './use-auth-links'

type ShownLink = CreatedLink & { title: string }

/** Makes a signup link, optionally tied to one email. */
function SignupLinkForm({ onCreated }: { onCreated: (link: ShownLink) => void }) {
  const t = useTranslations('UsersDialog')
  const createLink = useCreateSignupLink()
  const [email, setEmail] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    createLink.mutate(email.trim(), {
      onSuccess: (link) => onCreated({ ...link, title: t('signupLinkReady') }),
      onError: (error) => myToast({ message: getErrorMessage(error) }),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-1">
      <Label htmlFor="signup-link-email" className="text-sm text-muted-foreground">
        {t('signupLinkEmail')}
      </Label>
      <div className="flex gap-2">
        <Input
          id="signup-link-email"
          type="email"
          autoCapitalize="none"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="min-w-0"
        />
        <Button type="submit" disabled={createLink.isPending}>
          <UserPlus />
          {t('signupLink')}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t('signupLinkHint')}</p>
    </form>
  )
}

// Mounted only while the dialog is open, so the list is fetched when someone looks at it
function UserList() {
  const t = useTranslations('UsersDialog')
  const locale = useLocale()
  const { authMode } = useSession()
  const { users, loading } = useAdminUsers()
  const createResetLink = useCreateResetLink()
  const [link, setLink] = useState<ShownLink | null>(null)
  const isLocal = authMode === 'local'

  const handleReset = (userId: string, name: string) => {
    createResetLink.mutate(userId, {
      onSuccess: (created) => setLink({ ...created, title: t('resetLinkReady', { name }) }),
      onError: (error) => myToast({ message: getErrorMessage(error) }),
    })
  }

  if (loading) return <Loader />
  return (
    <div className="flex flex-col gap-3">
      {isLocal && <SignupLinkForm onCreated={setLink} />}
      {link && <LinkResult title={link.title} path={link.path} expiresAt={link.expiresAt} />}
      <ul className="flex flex-col gap-3">
        {users.map((user) => (
          <li key={user.id} className="flex flex-col gap-1 rounded-lg border p-3 sm:p-4">
            <div className="flex items-baseline gap-2">
              <Link to={getUserUrl(user.handle)} className="font-bold hover:underline">
                {user.displayName || user.handle}
              </Link>
              {user.displayName && (
                <span className="text-sm text-muted-foreground">{user.handle}</span>
              )}
            </div>
            <span className="break-all text-sm text-muted-foreground">{user.identity}</span>
            <span className="text-sm text-muted-foreground">
              {t('joined', { date: new Date(user.createdAt).toLocaleDateString(locale) })}
            </span>
            {isLocal && (
              <Button
                variant="outline"
                size="sm"
                className="mt-2 self-start"
                disabled={createResetLink.isPending}
                onClick={() => handleReset(user.id, user.displayName || user.handle)}
              >
                <KeyRound />
                {t('resetLink')}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The people with an account on this site, behind a button. Only the admin sees it. */
export function UsersDialog() {
  const t = useTranslations('SettingsPage')

  return (
    <ResponsiveDialog>
      <ResponsiveDialogTrigger asChild>
        <Button variant="outline">
          <Users />
          {t('usersShow')}
        </Button>
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{t('users')}</ResponsiveDialogTitle>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody>
          <UserList />
        </ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
