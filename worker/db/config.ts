import { DEFAULT_FEATURES, type Features, type User, type UserConfig } from '../../shared/types'
import type { Db, DbStatement } from './types'

type ConfigSource = Pick<User, 'language' | 'features'> | null | undefined

/**
 * The settings a request sees. The site name is the instance's. The language is `languageFrom`'s
 * (the `language` row that predates users is the fallback), and the feature switches are
 * `featuresFrom`'s, or the defaults when nobody is signed in.
 */
export async function getConfig(
  db: Db,
  languageFrom?: ConfigSource,
  featuresFrom: ConfigSource = languageFrom
): Promise<UserConfig> {
  const { results } = await db
    .prepare("SELECT key, value FROM config WHERE key IN ('name', 'language')")
    .all<{ key: string; value: string }>()
  const config: Record<string, string> = {}
  for (const row of results) config[row.key] = row.value

  const features: Features = featuresFrom?.features ?? DEFAULT_FEATURES
  return {
    name: config.name || 'KONYHA',
    language: languageFrom?.language || config.language || 'en',
    features: { ...features },
  }
}

export function configStatements(db: Db, updates: { name?: string }): DbStatement[] {
  return updates.name === undefined
    ? []
    : [
        db
          .prepare(
            "INSERT INTO config (key, value) VALUES ('name', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
          )
          .bind(updates.name),
      ]
}

export async function updateConfig(db: Db, updates: { name?: string }): Promise<void> {
  const statements = configStatements(db, updates)
  if (statements.length > 0) await db.batch(statements)
}
