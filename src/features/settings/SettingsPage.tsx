import { useTranslations } from 'use-intl'
import { Download, FileUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PageShell } from '@/app/layout/PageShell'
import { PageLayout } from '@/components/layout/PageLayout'
import { useConfig } from '@/hooks/use-config'
import { FeaturesDialog } from './FeaturesDialog'
import { UsersDialog } from '@/features/admin/UsersDialog'
import { SignInOutButton } from '@/features/auth/SignInOutButton'
import { LanguageSelect } from './LanguageSelect'
import { ProfileDialog } from './ProfileDialog'
import { useImportExport } from './use-import-export'
import { useStorageSafety } from './use-storage-safety'
import { useTheme, type Theme } from '@/app/providers/ThemeProvider'
import { useSession } from '@/app/providers/SessionProvider'
import { usePageTitle } from '@/hooks/use-page-title'
import { isClientMode } from '@/lib/client-mode'

export default function SettingsPage() {
  const t = useTranslations('SettingsPage')
  usePageTitle(t('settings'))
  const { theme, setTheme } = useTheme()
  const { signedIn, isAdmin } = useSession()
  const { isLoading: configLoading } = useConfig()
  const { handleExport, handleImport } = useImportExport()
  const { lastExport, persisted, refresh } = useStorageSafety()

  return (
    <PageShell
      sidebarPath="/settings"
      topBarContent={
        <div className="flex items-center gap-2">
          <span className="mr-4 font-bold ">{t('settings')}</span>
        </div>
      }
    >
      <PageLayout>
        <div className="flex flex-col gap-2 mb-3">
          <Label>{t('theme')}</Label>
          <Select onValueChange={(value) => setTheme(value as Theme)} value={theme}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dark">{t('dark')}</SelectItem>
              <SelectItem value="light">{t('light')}</SelectItem>
              <SelectItem value="system">{t('system')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {signedIn && (
          <>
            {/* One person owns everything in the client build, so the language is the whole profile */}
            {isClientMode ? (
              <div className="mt-3">
                <LanguageSelect />
              </div>
            ) : (
              <div className="flex flex-col items-start gap-2 mt-3">
                <Label>{t('profile')}</Label>
                <ProfileDialog />
              </div>
            )}
            <div className="flex flex-col items-start gap-2 mt-3">
              <Label>{t('features')}</Label>
              <p className="text-sm text-muted-foreground">{t('featuresIntro')}</p>
              <FeaturesDialog disabled={configLoading} />
            </div>
            {isAdmin && !isClientMode && (
              <div className="flex flex-col items-start gap-2 mt-3">
                <Label>{t('users')}</Label>
                <p className="text-sm text-muted-foreground">{t('usersIntro')}</p>
                <UsersDialog />
              </div>
            )}
            <div className="flex flex-col items-start gap-2 mt-3">
              <Label>{t('data')}</Label>

              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={async () => {
                    await handleExport()
                    refresh()
                  }}
                  variant="outline"
                >
                  <Download />
                  {t('export')}
                </Button>
                <Button asChild variant="outline" className="cursor-pointer">
                  <Label htmlFor="import-button">
                    <FileUp />
                    {t('import')}
                  </Label>
                </Button>
              </div>
              <input
                type="file"
                id="import-button"
                className="hidden"
                onChange={handleImport}
                accept=".json"
              />
              {isClientMode && (
                <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                  <p>{lastExport ? t('lastExported', { date: lastExport }) : t('neverExported')}</p>
                  {persisted === false && <p>{t('notPersisted')}</p>}
                </div>
              )}
            </div>
          </>
        )}
        {!isClientMode && (
          <div className="flex flex-col items-start gap-2 mt-3">
            <Label>{t('editMode')}</Label>
            <p className="text-sm text-muted-foreground">
              {signedIn ? t('editModeOn') : t('editModeOff')}
            </p>
            <SignInOutButton />
          </div>
        )}
      </PageLayout>
    </PageShell>
  )
}
