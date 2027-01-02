import { useFormatter, useTranslations } from 'use-intl'
import { SlidersHorizontal } from 'lucide-react'
import { BOTTOM_NAV_MAX } from '@shared/types'
import { Button } from '@/components/ui/button'
import { FeatureSwitches, visibleFeatureKeys } from '@/components/inputs/FeatureSwitches'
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
import { SettingsRow } from './SettingsRow'

type FeaturesRowProps = {
  /** The config is still loading, so the saved switches aren't known yet */
  disabled: boolean
}

/** Which features are on and which are off, with a button that opens the switches. */
export function FeaturesRow({ disabled }: FeaturesRowProps) {
  const t = useTranslations('SettingsPage')
  const format = useFormatter()
  const features = useFeatures()
  const { authMode } = useSession()
  const keys = visibleFeatureKeys(authMode)
  const names = (on: boolean) =>
    format.list(keys.filter((key) => features[key] === on).map((key) => t(`feature_${key}`)))
  const enabled = keys.some((key) => features[key])
  const disabledAny = keys.some((key) => !features[key])

  return (
    <SettingsRow
      label={t('features')}
      description={
        <>
          <p>{enabled ? t('featuresOn', { names: names(true) }) : t('featuresNoneOn')}</p>
          {disabledAny && <p>{t('featuresOff', { names: names(false) })}</p>}
        </>
      }
    >
      <ResponsiveDialog>
        <ResponsiveDialogTrigger asChild>
          <Button variant="outline" disabled={disabled}>
            <SlidersHorizontal />
            {t('featuresConfigure')}
          </Button>
        </ResponsiveDialogTrigger>
        <ResponsiveDialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t('features')}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {t('featuresDescription', { max: BOTTOM_NAV_MAX })}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody className="flex flex-col gap-3">
            <FeatureSwitches authMode={authMode} />
          </ResponsiveDialogBody>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </SettingsRow>
  )
}
