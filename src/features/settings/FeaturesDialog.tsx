import { useTranslations } from 'use-intl'
import { Archive, BookOpen, Inbox, Lightbulb, ShoppingCart, SlidersHorizontal } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { FEATURE_KEYS, type FeatureKey } from '@shared/types'
import { myToast } from '@/components/feedback/toast'
import { Badge } from '@/components/ui/badge'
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
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={id} className="text-base font-semibold">
            {t(`feature_${feature}`)}
          </Label>
          {isPublic && <Badge variant="outline">{t('featurePublic')}</Badge>}
        </div>
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {t(`feature_${feature}Description`)}
        </p>
        {isPublic && (
          <p className="text-sm text-muted-foreground">{t('feature_contributionsNote')}</p>
        )}
        <p className="text-sm text-muted-foreground/80">
          {t('featureWhenOff', { effect: t(`feature_${feature}Off`) })}
        </p>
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

type FeaturesDialogProps = {
  /** The config is still loading, so the saved switches aren't known yet */
  disabled: boolean
}

export function FeaturesDialog({ disabled }: FeaturesDialogProps) {
  const t = useTranslations('SettingsPage')
  const features = useFeatures()
  const { authMode } = useSession()
  const updateConfig = useUpdateConfig()
  const savingKey = updateConfig.isPending
    ? Object.keys(updateConfig.variables?.features ?? {})[0]
    : undefined

  const handleChange = (key: FeatureKey, enabled: boolean) => {
    updateConfig.mutate(
      { features: { [key]: enabled } },
      {
        onError: (error) =>
          myToast({ message: `${t('featuresSaveFailed')} ${getErrorMessage(error)}` }),
      }
    )
  }

  return (
    <ResponsiveDialog>
      <ResponsiveDialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          <SlidersHorizontal />
          {t('featuresConfigure')}
        </Button>
      </ResponsiveDialogTrigger>
      <ResponsiveDialogContent className="sm:max-w-xl">
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{t('features')}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>{t('featuresNote')}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <ResponsiveDialogBody className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto sm:max-h-[70vh]">
          {FEATURE_KEYS
            // With no accounts there is nobody to review a submission
            .filter((key) => key !== 'contributions' || authMode !== 'none')
            .map((key) => (
              <FeatureRow
                key={key}
                feature={key}
                enabled={features[key]}
                saving={savingKey === key}
                onChange={(enabled) => handleChange(key, enabled)}
              />
            ))}
        </ResponsiveDialogBody>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  )
}
