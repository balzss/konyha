import type { ReactNode } from 'react'
import type { FeatureKey } from '@shared/types'
import { useFeatures } from '@/hooks/use-features'
import { useConfig } from '@/hooks/use-config'
import NotFoundPage from '@/app/NotFoundPage'

/**
 * Renders its children while the feature is on and the not-found page while it is off.
 * It renders nothing until the config has loaded, because the defaults would show the
 * not-found page for a feature the user has switched on.
 */
export function FeatureGate({ feature, children }: { feature: FeatureKey; children: ReactNode }) {
  const { isPending } = useConfig()
  const features = useFeatures()
  if (isPending) return null
  return features[feature] ? <>{children}</> : <NotFoundPage />
}
