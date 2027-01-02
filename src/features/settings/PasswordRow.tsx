import { useTranslations } from 'use-intl'
import { KeyRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogTrigger,
} from '@/components/layout/ResponsiveDialog'
import { ChangePasswordForm } from '@/features/auth/ChangePasswordForm'
import { SettingsRow } from './SettingsRow'

/** Built-in accounts only. The form opens in a dialog so the page stays short. */
export function PasswordRow() {
  const t = useTranslations('SettingsPage')
  const auth = useTranslations('Auth')

  return (
    <SettingsRow label={auth('changePassword')} description={auth('changePasswordNote')}>
      <ResponsiveDialog>
        <ResponsiveDialogTrigger asChild>
          <Button variant="outline">
            <KeyRound />
            {t('passwordChange')}
          </Button>
        </ResponsiveDialogTrigger>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{auth('changePassword')}</ResponsiveDialogTitle>
          </ResponsiveDialogHeader>
          <ResponsiveDialogBody>
            <ChangePasswordForm />
          </ResponsiveDialogBody>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </SettingsRow>
  )
}
