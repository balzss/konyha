import { Link } from 'react-router-dom'
import { useLocale, useTranslations } from 'use-intl'
import NotFoundPage from '@/app/NotFoundPage'
import { PageShell } from '@/app/layout/PageShell'
import { useSession } from '@/app/providers/SessionProvider'
import { EditorOnly } from '@/components/layout/EditorOnly'
import { Loader } from '@/components/layout/Loader'
import { PageLayout } from '@/components/layout/PageLayout'
import { usePageTitle } from '@/hooks/use-page-title'
import { getUserUrl } from '@/lib/urls'
import { useAdminUsers } from './use-admin-users'

function UserList() {
  const t = useTranslations('AdminUsersPage')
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

/** The people with an account on this site. Only the admin sees it. */
export default function AdminUsersPage() {
  const t = useTranslations('AdminUsersPage')
  const { isAdmin, loading } = useSession()
  usePageTitle(t('title'))

  return (
    <EditorOnly>
      {!isAdmin && !loading ? (
        <NotFoundPage />
      ) : (
        <PageShell
          sidebarPath="/admin/users"
          topBarContent={<span className="mr-4 font-bold">{t('title')}</span>}
        >
          <PageLayout>
            <UserList />
          </PageLayout>
        </PageShell>
      )}
    </EditorOnly>
  )
}
