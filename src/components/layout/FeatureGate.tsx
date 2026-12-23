import type { ReactNode } from 'react'
import type { FeatureKey } from '@shared/types'
import { useFeatures } from '@/hooks/use-features'
import NotFoundPage from '@/app/NotFoundPage'

/** Renders its children while the feature is on and the not-found page while it is off. */
export function FeatureGate({ feature, children }: { feature: FeatureKey; children: ReactNode }) {
  const features = useFeatures()
  return features[feature] ? <>{children}</> : <NotFoundPage />
}
