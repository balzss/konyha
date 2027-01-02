import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useLocale, useTranslations } from 'use-intl'
import { KeyRound, Trash2, UserPlus, Users } from 'lucide-react'
import { useSession } from '@/app/providers/SessionProvider'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { myToast } from '@/components/feedback/toast'
import { Badge } from '@/components/ui/badge'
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
import {
  useCreateResetLink,
  useCreateSignupLink,
  type CreatedLink,
  type SignupLink,
} from './use-auth-links'
import { useDeleteUser } from './use-delete-user'

/** Makes a signup link, optionally tied to one email. */
function SignupLinkForm({ onCreated }: { onCreated: (link: SignupLink) => void }) {
  const t = useTranslations('UsersDialog')
  const createLink = useCreateSignupLink()
  const [email, setEmail] = useState('')

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    createLink.mutate(email.trim(), {
      onSuccess: (link) => {
        onCreated(link)
        setEmail('')
      },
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
  const tConfirm = useTranslations('ConfirmDialog')
  const locale = useLocale()
  const { authMode, user: me } = useSession()
  const { users, loading } = useAdminUsers()
  const createResetLink = useCreateResetLink()
  const deleteUser = useDeleteUser()
  const { confirm } = useConfirmDialog()
  const [signupLink, setSignupLink] = useState<SignupLink | null>(null)
  const [resetLinks, setResetLinks] = useState<Record<string, CreatedLink>>({})
  const isBuiltin = authMode === 'builtin'
  const isProxy = authMode === 'cloudflare-access' || authMode === 'trusted-header'

  const handleDelete = async (userId: string, name: string) => {
    const confirmed = await confirm({
      title: t('deleteUserTitle', { name }),
      description: t(isBuiltin ? 'deleteUserDescription' : 'deleteUserDescriptionProxy', { name }),
      confirmText: t('deleteUserConfirm'),
      cancelText: tConfirm('cancelButton'),
      destructive: true,
    })
    if (!confirmed) return
    deleteUser.mutate(userId, {
      onSuccess: () => myToast({ message: t('deleteUserDone', { name }) }),
      onError: (error) => myToast({ message: getErrorMessage(error) }),
    })
  }

  const handleReset = (userId: string) => {
    createResetLink.mutate(userId, {
      onSuccess: (created) => setResetLinks((current) => ({ ...current, [userId]: created })),
      onError: (error) => myToast({ message: getErrorMessage(error) }),
    })
  }

  if (loading) return <Loader />
  return (
    <div className="flex flex-col gap-3">
      {isBuiltin && <SignupLinkForm onCreated={setSignupLink} />}
      {isProxy && <p className="text-sm text-muted-foreground">{t('addUsersProxy')}</p>}
      {signupLink && <LinkResult title={t('signupLinkReady')} {...signupLink} />}
      <ul className="flex flex-col gap-3">
        {users.map((user) => {
          const name = user.displayName || user.handle
          const resetLink = resetLinks[user.id]
          return (
            <li key={user.id} className="flex flex-col gap-3 rounded-lg border p-3 sm:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link to={getUserUrl(user.handle)} className="font-bold hover:underline">
                  {name}
                </Link>
                {user.isAdmin && <Badge>{t('admin')}</Badge>}
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
                <dt className="text-muted-foreground">{t('labelEmail')}</dt>
                <dd className="min-w-0 break-all">{user.identity}</dd>
                <dt className="text-muted-foreground">{t('labelHandle')}</dt>
                <dd className="min-w-0 break-all">{user.handle}</dd>
                <dt className="text-muted-foreground">{t('labelJoined')}</dt>
                <dd>{new Date(user.createdAt).toLocaleDateString(locale)}</dd>
              </dl>
              <div className="flex flex-wrap gap-2">
                {isBuiltin && user.id !== me?.id && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={createResetLink.isPending}
                    onClick={() => handleReset(user.id)}
                  >
                    <KeyRound />
                    {t('resetLink')}
                  </Button>
                )}
                {!user.isAdmin && user.id !== me?.id && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={deleteUser.isPending}
                    onClick={() => handleDelete(user.id, name)}
                  >
                    <Trash2 />
                    {t('deleteUser')}
                  </Button>
                )}
              </div>
              {resetLink && <LinkResult title={t('resetLinkReady', { name })} {...resetLink} />}
            </li>
          )
        })}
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
