import { Link } from 'react-router-dom'
import { useLocale, useTranslations } from 'use-intl'
import { Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Loader } from '@/components/layout/Loader'
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from '@/components/layout/ResponsiveDialog'
import { getUserUrl } from '@/lib/urls'
import { useAdminUsers } from './use-admin-users'

// Mounted only while the dialog is open, so the list is fetched when someone looks at it
function UserList() {
  const t = useTranslations('UsersDialog')
  const locale = useLocale()
  const { users, loading } = useAdminUsers()

  if (loading) return <Loader />
  return (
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
        </li>
      ))}
    </ul>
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
