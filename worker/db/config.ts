import { DEFAULT_FEATURES, FEATURE_KEYS, type Features, type UserConfig } from '../../shared/types'
import type { Db, DbStatement } from './types'

const CONFIG_KEYS = ['name'] as const

/** Feature flags are stored one per row, as `feature_<name>` with 'true' or 'false'. */
const featureKey = (key: keyof Features) => `feature_${key}`

/**
 * The instance-wide settings, with the language of `languageFrom` when they have one. The
 * `language` row that predates users is only the fallback.
 */
export async function getConfig(
  db: Db,
  languageFrom?: { language: string | null } | null
): Promise<UserConfig> {
  const { results } = await db
    .prepare('SELECT key, value FROM config')
    .all<{ key: string; value: string }>()
  const config: Record<string, string> = {}
  for (const row of results) config[row.key] = row.value

  const features = { ...DEFAULT_FEATURES }
  for (const key of FEATURE_KEYS) {
    const stored = config[featureKey(key)]
    if (stored !== undefined) features[key] = stored === 'true'
  }

  return {
    name: config.name || 'KONYHA',
    language: languageFrom?.language || config.language || 'en',
    features,
  }
}

type ConfigUpdates = { name?: string; features?: Partial<Features> }

export function configStatements(db: Db, updates: ConfigUpdates): DbStatement[] {
  const upsert = (key: string, value: string) =>
    db
      .prepare(
        'INSERT INTO config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .bind(key, value)

  return [
    ...CONFIG_KEYS.filter((key) => updates[key] !== undefined).map((key) =>
      upsert(key, String(updates[key]))
    ),
    ...FEATURE_KEYS.filter((key) => updates.features?.[key] !== undefined).map((key) =>
      upsert(featureKey(key), String(updates.features?.[key]))
    ),
  ]
}

export async function updateConfig(db: Db, updates: ConfigUpdates): Promise<void> {
  const statements = configStatements(db, updates)
  if (statements.length > 0) await db.batch(statements)
}
