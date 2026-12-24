import { useTranslations } from 'use-intl'
import { Download, FileUp, LogIn, LogOut } from 'lucide-react'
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
import { useUpdateConfig } from './use-update-config'
import { useImportExport } from './use-import-export'
import { useTheme, type Theme } from '@/app/providers/ThemeProvider'
import { useSession } from '@/app/providers/SessionProvider'
import { clearPersistedCache } from '@/app/providers/persisted-cache'
import { usePageTitle } from '@/hooks/use-page-title'

type Language = 'hu' | 'en'

export default function SettingsPage() {
  const t = useTranslations('SettingsPage')
  usePageTitle(t('settings'))
  const { theme, setTheme } = useTheme()
  const { signedIn } = useSession()
  const { data: config, isLoading: configLoading } = useConfig()
  const updateConfig = useUpdateConfig()
  const { handleExport, handleImport } = useImportExport()

  const handleLanguageChange = (language: Language) => {
    updateConfig.mutate({ language })
  }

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
            {!configLoading && (
              <div className="flex flex-col gap-2 animate-in fade-in-0 duration-150 motion-reduce:animate-none">
                <Label>{t('language')}</Label>
                <Select onValueChange={handleLanguageChange} value={config?.language}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="hu">Magyar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex flex-col items-start gap-2 mt-4">
              <Label>{t('features')}</Label>
              <p className="text-sm text-muted-foreground">{t('featuresIntro')}</p>
              <FeaturesDialog disabled={configLoading} />
            </div>
            <div className="flex flex-col items-start gap-2 mt-4">
              <Label>{t('data')}</Label>

              <Button onClick={handleExport} variant="outline">
                <Download />
                {t('export')}
              </Button>
              <Button asChild variant="outline" className="cursor-pointer">
                <Label htmlFor="import-button">
                  <FileUp />
                  {t('import')}
                </Label>
              </Button>
              <input
                type="file"
                id="import-button"
                className="hidden"
                onChange={handleImport}
                accept=".json"
              />
            </div>
          </>
        )}
        <div className="flex flex-col items-start gap-2 mt-6">
          <Label>{t('editMode')}</Label>
          <p className="text-sm text-muted-foreground">
            {signedIn ? t('editModeOn') : t('editModeOff')}
          </p>
          {signedIn ? (
            <Button asChild variant="outline">
              <a href="/cdn-cgi/access/logout" onClick={() => void clearPersistedCache()}>
                <LogOut />
                {t('signOut')}
              </a>
            </Button>
          ) : (
            <Button asChild>
              <a href="/auth/login?next=/settings">
                <LogIn />
                {t('signIn')}
              </a>
            </Button>
          )}
        </div>
      </PageLayout>
    </PageShell>
  )
}
