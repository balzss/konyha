/** The first-run setup is owed to a signed-in user who hasn't finished or skipped it, wherever they are but on the setup page. */
export function needsOnboarding(
  user: { onboardedAt: string | null } | null,
  pathname: string,
  clientMode: boolean
) {
  return user !== null && user.onboardedAt === null && !clientMode && pathname !== '/welcome'
}
