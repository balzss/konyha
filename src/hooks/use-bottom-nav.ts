import { DEFAULT_BOTTOM_NAV, type BottomNavKey } from '@shared/types'
import { useConfig } from './use-config'

/** The features the user put in the mobile bottom bar, in order. Each also needs its switch on. */
export function useBottomNav(): BottomNavKey[] {
  const { data } = useConfig()
  return data?.bottomNav ?? DEFAULT_BOTTOM_NAV
}
