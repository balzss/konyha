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
import { FeaturesRow } from './FeaturesRow'
import { SettingsRow } from './SettingsRow'
import { SettingsSection } from './SettingsSection'
import { UsersDialog } from '@/features/admin/UsersDialog'
import { SignInOutButton } from '@/features/auth/SignInOutButton'
import { LanguageSelect } from '@/components/inputs/LanguageSelect'
import { PasswordRow } from './PasswordRow'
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
  const { signedIn, isAdmin, authMode } = useSession()
  const { isLoading: configLoading } = useConfig()
  const { handleExport, handleImport, importing } = useImportExport()
  const { lastExport, persisted, refresh } = useStorageSafety()

  // Behind a trusted-header proxy there is nothing to sign out of
  const showSignInOut = !isClientMode && !(signedIn && authMode === 'trusted-header')

  return (
    <PageShell
      sidebarPath="/settings"
      topBarContent={
        <div className="flex items-center gap-2">
          <span className="mr-4 font-bold">{t('settings')}</span>
        </div>
      }
    >
      <PageLayout>
        <div className="flex flex-col gap-6">
          {(signedIn || showSignInOut) && (
            <SettingsSection title={t('account')}>
              {/* One person owns everything in the client build, so there is no profile to edit */}
              {signedIn && !isClientMode && <ProfileDialog />}
              {signedIn && authMode === 'local' && <PasswordRow />}
              {showSignInOut && (
                <SettingsRow
                  label={signedIn ? t('signedInLabel') : t('signedOutLabel')}
                  description={signedIn ? undefined : t('accountSignedOut')}
                >
                  <SignInOutButton />
                </SettingsRow>
              )}
            </SettingsSection>
          )}

          <SettingsSection title={t('customize')}>
            {signedIn && (
              <SettingsRow
                label={t('language')}
                description={t('languageDescription')}
                htmlFor="language-select"
              >
                <LanguageSelect />
              </SettingsRow>
            )}
            {signedIn && <FeaturesRow disabled={configLoading} />}
            <SettingsRow label={t('theme')} description={t('themeHint')} htmlFor="theme-select">
              <Select onValueChange={(value) => setTheme(value as Theme)} value={theme}>
                <SelectTrigger id="theme-select" className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dark">{t('dark')}</SelectItem>
                  <SelectItem value="light">{t('light')}</SelectItem>
                  <SelectItem value="system">{t('system')}</SelectItem>
                </SelectContent>
              </Select>
            </SettingsRow>
          </SettingsSection>

          {signedIn && (
            <SettingsSection title={t('data')}>
              <SettingsRow label={t('library')} description={t('libraryDescription')}>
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
                  <Button
                    asChild
                    variant="outline"
                    className="cursor-pointer"
                    aria-disabled={importing}
                  >
                    <Label htmlFor="import-button">
                      <FileUp />
                      {importing ? t('importing') : t('import')}
                    </Label>
                  </Button>
                  <input
                    type="file"
                    id="import-button"
                    className="hidden"
                    onChange={handleImport}
                    disabled={importing}
                    accept=".json"
                  />
                </div>
              </SettingsRow>
              {isClientMode && (
                <div className="flex flex-col gap-1 p-3 text-sm text-muted-foreground sm:p-4">
                  <p>{lastExport ? t('lastExported', { date: lastExport }) : t('neverExported')}</p>
                  {persisted === false && <p>{t('notPersisted')}</p>}
                </div>
              )}
            </SettingsSection>
          )}

          {signedIn && isAdmin && !isClientMode && (
            <SettingsSection title={t('admin')}>
              <SettingsRow label={t('users')} description={t('usersIntro')}>
                <UsersDialog />
              </SettingsRow>
            </SettingsSection>
          )}
        </div>
      </PageLayout>
    </PageShell>
  )
}
