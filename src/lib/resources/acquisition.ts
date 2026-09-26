// Resource module — acquisition surfaces (/acquisition). React-free.
// POST /acquisition/launch-grant (ADR-0037 decision 4) — issue this org's ¥50
// launch grant, idempotent per org. The 200 body is the DECISION, not an error
// path: granted=false with reason existing/phone_limit/ip_limit/no_identity is
// a recorded refusal, so the signup CTA keeps working and never 5xx's.
import { apiFetch } from '@/lib/api'
import type { LaunchGrantChannel, LaunchGrantReason } from '@/lib/acquisition'
import type { paths } from '@/types/openapi'

type LaunchGrantWire = paths['/acquisition/launch-grant']['post']['responses'][200]['content']['application/json']

/** Peeled decision payload — {success,data:{…}} loses both envelope layers. */
export type LaunchGrantDecision = LaunchGrantWire['data']

// The channel list is hand-kept in @/lib/acquisition (the generated contract is
// types-only), so pin it against the wire enum: tsc fails the moment the
// backend's enum moves and the two drift apart.
type WireChannel = NonNullable<
  NonNullable<paths['/acquisition/launch-grant']['post']['requestBody']>['content']['application/json']['channel']
>
type AssertEqual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never
const CHANNEL_PARITY: AssertEqual<LaunchGrantChannel, WireChannel> = true
void CHANNEL_PARITY

/** Reason is the wire union — the branch vocabulary of the CTA's answer. */
export type { LaunchGrantChannel, LaunchGrantReason }

export function claimLaunchGrant(
  orgId: string,
  input: { channel: LaunchGrantChannel; source: string | null },
): Promise<LaunchGrantDecision> {
  return apiFetch<LaunchGrantDecision>('/acquisition/launch-grant', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input.source ? input : { channel: input.channel }),
  })
}
