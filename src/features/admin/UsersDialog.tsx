import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useLocale, useTranslations } from 'use-intl'
import { Copy, KeyRound, Trash2, UserPlus, Users } from 'lucide-react'
import { useSession } from '@/app/providers/SessionProvider'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { myToast } from '@/components/feedback/toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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
import { LinkResult, linkUrl, useCopy } from './LinkResult'
import { useAdminUsers } from './use-admin-users'
import {
  useCreateResetLink,
  useCreateSignupLinks,
  type CreatedLink,
  type SignupLink,
} from './use-auth-links'
import { useDeleteUser } from './use-delete-user'

const MAX_SIGNUP_LINKS = 10

/** The emails typed one per line or separated by commas or spaces, without blanks. */
const parseEmails = (text: string) => text.split(/[\s,;]+/).filter(Boolean)

/** Makes signup links: one per email typed, or a number of open ones. */
function SignupLinkForm({ onCreated }: { onCreated: (links: SignupLink[]) => void }) {
  const t = useTranslations('UsersDialog')
  const createLinks = useCreateSignupLinks()
  const [emails, setEmails] = useState('')
  const [count, setCount] = useState('1')
  const hasEmails = parseEmails(emails).length > 0

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const list = parseEmails(emails)
    createLinks.mutate(list.length ? { emails: list } : { count: Number(count) || 1 }, {
      onSuccess: (links) => {
        onCreated(links)
        setEmails('')
      },
      onError: (error) => myToast({ message: getErrorMessage(error) }),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <Label htmlFor="signup-link-emails" className="text-sm text-muted-foreground">
          {t('signupLinkEmails')}
        </Label>
        <Textarea
          id="signup-link-emails"
          autoCapitalize="none"
          rows={3}
          value={emails}
          onChange={(event) => setEmails(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="signup-link-count" className="text-sm text-muted-foreground">
            {t('signupLinkCount')}
          </Label>
          <Input
            id="signup-link-count"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_SIGNUP_LINKS}
            disabled={hasEmails}
            value={hasEmails ? String(parseEmails(emails).length) : count}
            onChange={(event) => setCount(event.target.value)}
            className="w-24"
          />
        </div>
        <Button type="submit" disabled={createLinks.isPending}>
          <UserPlus />
          {t('signupLink')}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('signupLinkHint', { max: MAX_SIGNUP_LINKS })}
      </p>
    </form>
  )
}

/** The signup links just made, each with its own copy button, and one to copy them all. */
function SignupLinks({ links }: { links: SignupLink[] }) {
  const t = useTranslations('UsersDialog')
  const copy = useCopy()
  const all = links
    .map((link) => (link.email ? `${link.email}: ${linkUrl(link.path)}` : linkUrl(link.path)))
    .join('\n')

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold">{t(links.length > 1 ? 'signupLinksReady' : 'signupLinkReady')}</p>
        {links.length > 1 && (
          <Button variant="outline" size="sm" onClick={() => copy(all)}>
            <Copy />
            {t('copyAll')}
          </Button>
        )}
      </div>
      {links.map((link) => (
        <LinkResult key={link.path} {...link} />
      ))}
    </div>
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
  const [signupLinks, setSignupLinks] = useState<SignupLink[]>([])
  const [resetLinks, setResetLinks] = useState<Record<string, CreatedLink>>({})
  const isLocal = authMode === 'local'

  const handleDelete = async (userId: string, name: string) => {
    const confirmed = await confirm({
      title: t('deleteUserTitle', { name }),
      description: t(isLocal ? 'deleteUserDescription' : 'deleteUserDescriptionProxy', { name }),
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
      {isLocal && <SignupLinkForm onCreated={setSignupLinks} />}
      {signupLinks.length > 0 && <SignupLinks links={signupLinks} />}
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
                {isLocal && user.id !== me?.id && (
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
