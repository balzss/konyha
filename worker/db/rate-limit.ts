import type { Db } from './types'

export type RateLimitResult = {
  allowed: boolean
  /** Seconds until the window ends and the key may try again. */
  retryAfter: number
}

/**
 * Counts one hit against `key` and says whether it fits in `limit` hits per `windowSeconds`.
 * Hits over the limit still count, so a client that keeps trying stays blocked until the window
 * ends. The upsert is a single statement, so concurrent requests can't both read the same count.
 * Expired counters are deleted on write.
 */
export async function rateLimit(
  db: Db,
  key: string,
  limit: number,
  windowSeconds: number,
  now = Math.floor(Date.now() / 1000)
): Promise<RateLimitResult> {
  await db.prepare('DELETE FROM rate_limits WHERE expires_at <= ?').bind(now).run()
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, count, expires_at) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN expires_at <= ? THEN 1 ELSE count + 1 END,
         expires_at = CASE WHEN expires_at <= ? THEN ? ELSE expires_at END
       RETURNING count, expires_at`
    )
    .bind(key, now + windowSeconds, now, now, now + windowSeconds)
    .first<{ count: number; expires_at: number }>()
  return { allowed: row!.count <= limit, retryAfter: Math.max(0, row!.expires_at - now) }
}
