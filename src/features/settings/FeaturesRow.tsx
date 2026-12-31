import { useFormatter, useTranslations } from 'use-intl'
import { Archive, BookOpen, Inbox, Lightbulb, ShoppingCart, SlidersHorizontal } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { FEATURE_KEYS, type FeatureKey } from '@shared/types'
import { myToast } from '@/components/feedback/toast'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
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
import { getErrorMessage } from '@/lib/utils'
import { SettingsRow } from './SettingsRow'
import { useUpdateConfig } from './use-update-config'

// Typed by key, so a new feature fails to compile until it has an icon. They match the menus.
const FEATURE_ICONS: Record<FeatureKey, LucideIcon> = {
  shoppingList: ShoppingCart,
  ideas: Lightbulb,
  knowledge: BookOpen,
  archive: Archive,
  contributions: Inbox,
}

type FeatureRowProps = {
  feature: FeatureKey
  enabled: boolean
  saving: boolean
  onChange: (enabled: boolean) => void
}

/** One feature: what it is, what turning it off hides, and its switch. */
function FeatureRow({ feature, enabled, saving, onChange }: FeatureRowProps) {
  const t = useTranslations('SettingsPage')
  const Icon = FEATURE_ICONS[feature]
  const id = `feature-${feature}`
  const isPublic = feature === 'contributions'

  return (
    <div className="flex items-start gap-3 rounded-lg border p-3 sm:p-4">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Label htmlFor={id} className="text-base font-semibold">
          {t(`feature_${feature}`)}
        </Label>
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {t(`feature_${feature}Description`)}
        </p>
        {isPublic && (
          <p className="text-sm text-muted-foreground">{t('feature_contributionsNote')}</p>
        )}
        <p className="text-sm text-muted-foreground/80">{t(`feature_${feature}Off`)}</p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-description`}
        className="mt-1"
        checked={enabled}
        disabled={saving}
        onCheckedChange={onChange}
      />
    </div>
  )
}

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
  const updateConfig = useUpdateConfig()
  const savingKey = updateConfig.isPending
    ? Object.keys(updateConfig.variables?.features ?? {})[0]
    : undefined

  // With no accounts there is nobody to review a submission
  const keys = FEATURE_KEYS.filter((key) => key !== 'contributions' || authMode !== 'none')
  const names = (on: boolean) =>
    format.list(keys.filter((key) => features[key] === on).map((key) => t(`feature_${key}`)))
  const enabled = keys.some((key) => features[key])
  const disabledAny = keys.some((key) => !features[key])

  const handleChange = (key: FeatureKey, value: boolean) => {
    updateConfig.mutate(
      { features: { [key]: value } },
      {
        onError: (error) =>
          myToast({ message: `${t('featuresSaveFailed')} ${getErrorMessage(error)}` }),
      }
    )
  }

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
            <ResponsiveDialogDescription>{t('featuresDescription')}</ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody className="flex flex-col gap-3">
            {keys.map((key) => (
              <FeatureRow
                key={key}
                feature={key}
                enabled={features[key]}
                saving={savingKey === key}
                onChange={(value) => handleChange(key, value)}
              />
            ))}
          </ResponsiveDialogBody>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </SettingsRow>
  )
}
