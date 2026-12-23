import { useTranslations } from 'use-intl'
import { SlidersHorizontal } from 'lucide-react'
import { FEATURE_KEYS, type FeatureKey } from '@shared/types'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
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
import { useFeatures } from '@/hooks/use-features'
import { useUpdateConfig } from './use-update-config'

type FeaturesDialogProps = {
  /** The config is still loading, so the saved switches aren't known yet */
  disabled: boolean
}

export function FeaturesDialog({ disabled }: FeaturesDialogProps) {
  const t = useTranslations('SettingsPage')
  const features = useFeatures()
  const updateConfig = useUpdateConfig()

  const handleChange = (key: FeatureKey, enabled: boolean) => {
    updateConfig.mutate({ features: { ...features, [key]: enabled } })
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
          {FEATURE_KEYS.map((key) => (
            <div key={key} className="flex items-start gap-2">
              <Checkbox
                id={`feature-${key}`}
                className="mt-0.5"
                checked={features[key]}
                onCheckedChange={(checked) => handleChange(key, checked === true)}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor={`feature-${key}`}>{t(`feature_${key}`)}</Label>
                <p className="text-sm text-muted-foreground">{t(`feature_${key}Description`)}</p>
              </div>
            </div>
          ))}
        </ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
