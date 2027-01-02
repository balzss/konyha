import { useTranslations } from 'use-intl'
import { Archive, BookOpen, Inbox, Lightbulb, ShoppingCart } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  BOTTOM_NAV_KEYS,
  BOTTOM_NAV_MAX,
  FEATURE_KEYS,
  type BottomNavKey,
  type FeatureKey,
} from '@shared/types'
import { myToast } from '@/components/feedback/toast'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useBottomNav } from '@/hooks/use-bottom-nav'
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
  /** Whether the feature is in the phone's bottom bar, and how to change it. Left out where the bar isn't offered. */
  bottomNav?: { checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }
  /** One row in a list, without the box and the contributions note */
  compact: boolean
}

/** One feature: what it is, its switch and where it shows. */
function FeatureRow({ feature, enabled, saving, onChange, bottomNav, compact }: FeatureRowProps) {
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
        {enabled && bottomNav && (
          <div className="mt-1 flex items-center gap-2">
            <Checkbox
              id={`${id}-bottom-nav`}
              checked={bottomNav.checked}
              disabled={bottomNav.disabled}
              onCheckedChange={(value) => bottomNav.onChange(value === true)}
            />
            <Label htmlFor={`${id}-bottom-nav`} className="text-sm font-normal">
              {t('featureBottomNav')}
            </Label>
          </div>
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
  const bottomNav = useBottomNav()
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

  const keys = visibleFeatureKeys(authMode)
  // A feature that is switched off can't be in the bar, so it doesn't count toward the limit
  const inBar = bottomNav.filter((key) => keys.includes(key) && features[key])
  const isBottomNavKey = (key: FeatureKey): key is BottomNavKey =>
    (BOTTOM_NAV_KEYS as readonly string[]).includes(key)

  const handleBottomNav = (key: BottomNavKey, checked: boolean) => {
    updateConfig.mutate(
      { bottomNav: checked ? [...inBar, key] : inBar.filter((item) => item !== key) },
      {
        onError: (error) =>
          myToast({ message: `${t('featuresSaveFailed')} ${getErrorMessage(error)}` }),
      }
    )
  }

  return (
    <>
      {keys.map((key) => (
        <FeatureRow
          key={key}
          feature={key}
          enabled={features[key]}
          saving={savingKey === key}
          onChange={(value) => handleChange(key, value)}
          bottomNav={
            compact || !isBottomNavKey(key)
              ? undefined
              : {
                  checked: inBar.includes(key),
                  disabled:
                    updateConfig.isPending ||
                    (!inBar.includes(key) && inBar.length >= BOTTOM_NAV_MAX),
                  onChange: (checked) => handleBottomNav(key, checked),
                }
          }
          compact={compact}
        />
      ))}
    </>
  )
}
