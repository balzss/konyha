import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/app/providers/SessionProvider'
import type { User } from '@shared/types'

/** Every user on the instance. Only the admin may ask, so it waits for the session to say so. */
export function useAdminUsers() {
  const { isAdmin } = useSession()
  const { data, isPending } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => api<User[]>('/api/admin/users'),
    enabled: isAdmin,
  })
  return { users: data ?? [], loading: isAdmin && isPending }
}
