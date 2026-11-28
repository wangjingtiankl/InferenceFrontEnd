import { DEMO } from './seed/identity'

export const OPERATOR_USER_IDS: ReadonlySet<string> = new Set([DEMO.userId])

export function isOperator(userId: string | null | undefined): boolean {
  if (!userId) return false
  return OPERATOR_USER_IDS.has(userId)
}
