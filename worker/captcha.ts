import type { Env } from './env'

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** True when both Turnstile keys are set. Without them the contribute form has no captcha. */
export const isCaptchaConfigured = (env: Env) =>
  Boolean(env.TURNSTILE_SECRET && env.TURNSTILE_SITE_KEY)

/**
 * Asks Cloudflare whether a Turnstile token is genuine. Fails closed: a missing token, a rejected
 * one, a network error and a timeout all return false.
 */
export async function verifyTurnstile(
  env: Env,
  token: string | undefined,
  ip: string
): Promise<boolean> {
  if (!token || !env.TURNSTILE_SECRET) return false
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token })
  if (ip !== 'unknown') body.set('remoteip', ip)
  try {
    const response = await fetch(SITEVERIFY, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return false
    const result = (await response.json()) as { success?: boolean }
    return result.success === true
  } catch {
    return false
  }
}
