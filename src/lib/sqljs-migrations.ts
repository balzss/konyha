import type { Migration } from '@shared/migrations'

const files = import.meta.glob('/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** Every file in `migrations/`, bundled into the build so the browser can migrate its own database. */
export const bundledMigrations: Migration[] = Object.entries(files).map(([path, sql]) => ({
  name: path.slice(path.lastIndexOf('/') + 1),
  sql,
}))
