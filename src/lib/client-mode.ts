import type { RecipeStatus } from '@shared/types'

/** True in the build that runs without a server, where one person owns everything in their own browser. */
export const isClientMode = import.meta.env.VITE_MODE === 'client'

/**
 * The status "ready" saves as. With no server nothing is public, and `ready_private` is the safer
 * value if the data is later imported into a server instance.
 */
export const READY_STATUS: RecipeStatus = isClientMode ? 'ready_private' : 'ready_public'

/** The status as the "marked as" messages name it. The client build says plain "ready". */
export const statusMessageValue = (status: RecipeStatus) =>
  isClientMode && status !== 'development' ? 'ready' : status
