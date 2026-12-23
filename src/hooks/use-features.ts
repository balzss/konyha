import { DEFAULT_FEATURES, type Features } from '@shared/types'
import { useConfig } from '@/hooks/use-config'

/** Which optional parts of the interface are on. The defaults apply while the config loads. */
export function useFeatures(): Features {
  const { data } = useConfig()
  return { ...DEFAULT_FEATURES, ...data?.features }
}
