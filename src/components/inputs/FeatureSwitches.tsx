import { useTranslations } from 'use-intl'
import { Archive, BookOpen, Inbox, Lightbulb, ShoppingCart } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { FEATURE_KEYS, type FeatureKey } from '@shared/types'
import { myToast } from '@/components/feedback/toast'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useFeatures } from '@/hooks/use-features'
import { useUpdateConfig } from '@/hooks/use-update-config'
import { cn, getErrorMessage } from '@/lib/utils'

// Typed by key, so a new feature fails to compile until it has an icon. They match the menus.
const FEATURE_ICONS: Record<FeatureKey, LucideIcon> = {
  shoppingList: ShoppingCart,
  ideas: Lightbulb,
  knowledge: BookOpen,
  archive: Archive,
  contributions: Inbox,
}

/** The features the user can switch. With no accounts there is nobody to review a contribution. */
export const visibleFeatureKeys = (authMode: string | undefined) =>
  FEATURE_KEYS.filter((key) => key !== 'contributions' || authMode !== 'none')

type FeatureRowProps = {
  feature: FeatureKey
  enabled: boolean
  saving: boolean
  onChange: (enabled: boolean) => void
  /** One row in a list, without the box and the note on what turning it off hides */
  compact: boolean
}

/** One feature: what it is, what turning it off hides, and its switch. */
function FeatureRow({ feature, enabled, saving, onChange, compact }: FeatureRowProps) {
  const t = useTranslations('SettingsPage')
  const Icon = FEATURE_ICONS[feature]
  const id = `feature-${feature}`
  const isPublic = feature === 'contributions'

  return (
    <div
      className={cn(
        'flex items-start gap-3 p-3 sm:p-4',
        compact ? 'border-b last:border-b-0' : 'rounded-lg border'
      )}
    >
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
        {isPublic && !compact && (
          <p className="text-sm text-muted-foreground">{t('feature_contributionsNote')}</p>
        )}
        {!compact && (
          <p className="text-sm text-muted-foreground/80">{t(`feature_${feature}Off`)}</p>
        )}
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

type FeatureSwitchesProps = {
  authMode: string | undefined
  compact?: boolean
}

/** A switch for each feature the user can turn on or off. Each saves as soon as it changes. */
export function FeatureSwitches({ authMode, compact = false }: FeatureSwitchesProps) {
  const t = useTranslations('SettingsPage')
  const features = useFeatures()
  const updateConfig = useUpdateConfig()
  const savingKey = updateConfig.isPending
    ? Object.keys(updateConfig.variables?.features ?? {})[0]
    : undefined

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
    <>
      {visibleFeatureKeys(authMode).map((key) => (
        <FeatureRow
          key={key}
          feature={key}
          enabled={features[key]}
          saving={savingKey === key}
          onChange={(value) => handleChange(key, value)}
          compact={compact}
        />
      ))}
    </>
  )
}
