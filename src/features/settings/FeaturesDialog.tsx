import { useTranslations } from 'use-intl'
import { SlidersHorizontal } from 'lucide-react'
import { FEATURE_KEYS, type FeatureKey } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from '@/components/layout/ResponsiveDialog'
import { useSession } from '@/app/providers/SessionProvider'
import { useFeatures } from '@/hooks/use-features'
import { useUpdateConfig } from './use-update-config'

type FeaturesDialogProps = {
  /** The config is still loading, so the saved switches aren't known yet */
  disabled: boolean
}

export function FeaturesDialog({ disabled }: FeaturesDialogProps) {
  const t = useTranslations('SettingsPage')
  const features = useFeatures()
  const { authMode } = useSession()
  const updateConfig = useUpdateConfig()

  const handleChange = (key: FeatureKey, enabled: boolean) => {
    updateConfig.mutate({ features: { [key]: enabled } })
  }

  return (
    <ResponsiveDialog>
      <ResponsiveDialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          <SlidersHorizontal />
          {t('featuresConfigure')}
        </Button>
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent>
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{t('features')}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>{t('featuresNote')}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody className="flex flex-col gap-3">
          {FEATURE_KEYS
            // With no accounts there is nobody to review a submission
            .filter((key) => key !== 'contributions' || authMode !== 'none')
            .map((key) => (
              <div key={key} className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <Label htmlFor={`feature-${key}`}>{t(`feature_${key}`)}</Label>
                  <p className="text-sm text-muted-foreground">{t(`feature_${key}Description`)}</p>
                </div>
                <Switch
                  id={`feature-${key}`}
                  className="mt-0.5"
                  checked={features[key]}
                  onCheckedChange={(checked) => handleChange(key, checked)}
                />
              </div>
            ))}
        </ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
