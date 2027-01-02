import {
  DEFAULT_BOTTOM_NAV,
  DEFAULT_FEATURES,
  type Features,
  type User,
  type UserConfig,
} from '../../shared/types'
import type { Db } from './types'

type ConfigSource = Pick<User, 'language' | 'features' | 'bottomNav'> | null | undefined

/**
 * The settings a request sees. The language is `languageFrom`'s (the `language` row that predates
 * users is the fallback), and the feature switches are `featuresFrom`'s, or the defaults when
 * nobody is signed in. The bottom bar is `featuresFrom`'s too.
 */
export async function getConfig(
  db: Db,
  languageFrom?: ConfigSource,
  featuresFrom: ConfigSource = languageFrom
): Promise<UserConfig> {
  const { results } = await db
    .prepare("SELECT key, value FROM config WHERE key = 'language'")
    .all<{ key: string; value: string }>()
  const config: Record<string, string> = {}
  for (const row of results) config[row.key] = row.value

  const features: Features = featuresFrom?.features ?? DEFAULT_FEATURES
  return {
    language: languageFrom?.language || config.language || 'en',
    features: { ...features },
    bottomNav: [...(featuresFrom?.bottomNav ?? DEFAULT_BOTTOM_NAV)],
  }
}
