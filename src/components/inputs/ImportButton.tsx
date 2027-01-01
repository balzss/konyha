import type { ChangeEvent } from 'react'
import { useTranslations } from 'use-intl'
import { FileUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

type ImportButtonProps = {
  /** Unique on the page, because the button is a label for a hidden file input. */
  id: string
  onImport: (event: ChangeEvent<HTMLInputElement>) => void
  importing: boolean
}

/** Picks a library file to import. The caller's `useImportExport` does the import. */
export function ImportButton({ id, onImport, importing }: ImportButtonProps) {
  const t = useTranslations('SettingsPage')

  return (
    <>
      <Button asChild variant="outline" className="cursor-pointer" aria-disabled={importing}>
        <Label htmlFor={id}>
          <FileUp />
          {importing ? t('importing') : t('import')}
        </Label>
      </Button>
      <input
        type="file"
        id={id}
        className="hidden"
        onChange={onImport}
        disabled={importing}
        accept=".json"
      />
    </>
  )
}
