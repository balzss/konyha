import { useEffect } from 'react'
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '@/lib/api'
import { useSession } from '@/app/providers/SessionProvider'
import { appendToList } from './lib/append-to-list'
import {
  clearPendingShoppingList,
  loadPendingShoppingList,
  savePendingShoppingList,
} from './pending-shopping-list'
import type { ShoppingListItem } from '@shared/types'

const MUTATION_KEY = ['shoppingList']

// A list the server hasn't confirmed yet is newer than anything it holds, so it wins
const fetchShoppingList = async () =>
  (await loadPendingShoppingList()) ?? api<ShoppingListItem[]>('/api/shopping-list')

/**
 * Hook to fetch shopping list items. The list is only readable in edit mode.
 * Pass `poll` on the page that edits the list, so changes from another device show up there.
 */
export const useShoppingList = ({ poll = false }: { poll?: boolean } = {}) => {
  const { signedIn } = useSession()
  const {
    data: shoppingList,
    isPending: loading,
    errorUpdateCount,
  } = useQuery({
    queryKey: ['shoppingList'],
    queryFn: fetchShoppingList,
    enabled: signedIn,
    refetchInterval: poll ? 5_000 : false,
  })

  // Without the server's list there is nothing safe to edit: saving would replace it with whatever is on screen
  const loaded = shoppingList !== undefined
  return {
    shoppingList: shoppingList || [],
    loaded,
    loading: loading && errorUpdateCount === 0,
    failed: !loaded && errorUpdateCount > 0,
  }
}

/**
 * Hook for shopping list mutations.
 * Every save is kept on the device until the server confirms it, and is retried until it goes through.
 */
export const useShoppingListMutations = () => {
  const queryClient = useQueryClient()

  const { mutate, isError } = useMutation({
    mutationKey: MUTATION_KEY,
    // Saves run one after another, so a retried old list can't land after a newer one
    scope: { id: 'shoppingList' },
    // Weak signal reports as online, so don't wait for the browser to say so
    networkMode: 'always',
    retry: (_count, error) => !(error instanceof ApiError && error.status < 500),
    retryDelay: (count) => Math.min(1000 * 2 ** count, 30_000),
    mutationFn: (items: ShoppingListItem[]) =>
      api<{ message: string }>('/api/shopping-list', { method: 'PUT', json: items }),
    onSuccess: async (_data, items) => {
      // A newer list is waiting behind this one, so keep it and leave the cache alone
      const pending = await loadPendingShoppingList()
      if (JSON.stringify(pending) !== JSON.stringify(items)) return
      await clearPendingShoppingList()
      // Set cache directly instead of refetching to avoid overwriting
      // local state with stale server data during active editing
      queryClient.setQueryData(['shoppingList'], items)
    },
  })

  // Send what a closed app or a failed retry left behind
  useEffect(() => {
    const flush = async () => {
      if (queryClient.isMutating({ mutationKey: MUTATION_KEY }) > 0) return
      const pending = await loadPendingShoppingList()
      if (pending) mutate(pending)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void flush()
    }
    void flush()
    window.addEventListener('online', flush)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', flush)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [queryClient, mutate])

  // A save that is still on its first attempt is just in flight, so only retries count
  const retrying = useMutationState({
    filters: { mutationKey: MUTATION_KEY, status: 'pending' },
    select: (mutation) => mutation.state.failureCount > 0,
  }).some(Boolean)

  const saveShoppingList = (items: ShoppingListItem[]) =>
    savePendingShoppingList(items).then(async () => {
      // A refetch that started before this save would bring back the old list and overwrite the edit on screen
      await queryClient.cancelQueries({ queryKey: MUTATION_KEY })
      queryClient.setQueryData(MUTATION_KEY, items)
      mutate(items)
    })

  return {
    saveShoppingList: (items: ShoppingListItem[]) => void saveShoppingList(items),
    /**
     * Puts new unchecked items at the end of the open ones, on top of the latest list. Offline it
     * builds on the last list seen. Returns false when there is no list to build on.
     */
    addShoppingItems: async (texts: string[]) => {
      const latest = await queryClient
        .fetchQuery({ queryKey: MUTATION_KEY, queryFn: fetchShoppingList, staleTime: 0 })
        .catch(() => queryClient.getQueryData<ShoppingListItem[]>(MUTATION_KEY))
      if (!latest) return false
      await saveShoppingList(appendToList(latest, texts))
      return true
    },
    /** True when a save has failed and hasn't reached the server yet, including a failure that won't be retried. */
    unsynced: retrying || isError,
  }
}
