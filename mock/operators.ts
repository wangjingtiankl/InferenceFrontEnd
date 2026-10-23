// Platform operator roster — USER-level and platform-wide: the SAME roster the
// backend's admin-guard consults for /admin/* and for
// GET /deployments/metered-eligibility (operatorIds.has(user.id)). It fails
// closed: an empty roster denies everyone.
//
// The demo account is the declared operator; every other seeded user (Alice)
// is a plain tenant member — a signed-in non-operator, not an admin.

import { DEMO } from './seed/identity'

/** The declared platform operators, by user id. */
export const OPERATOR_USER_IDS: ReadonlySet<string> = new Set([DEMO.userId])

/** Is this session user a declared platform operator? An absent id — or an
 *  empty roster — denies everyone (the backend's fail-closed rule). */
export function isOperator(userId: string | null | undefined): boolean {
  if (!userId) return false
  return OPERATOR_USER_IDS.has(userId)
}
