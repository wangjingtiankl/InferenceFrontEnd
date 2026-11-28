import { apiFetch } from '@/lib/api'
import type { AcquisitionChannel } from '@/lib/acquisition'
import type { paths } from '@/types/openapi'

type ReferralBindWire = paths['/api/acquisition/referral-bind']['post']['responses'][200]['content']['application/json']

export type ReferralBindDecision = ReferralBindWire['data']

type WireChannel = NonNullable<
  NonNullable<paths['/api/acquisition/referral-bind']['post']['requestBody']>['content']['application/json']['channel']
>
type AssertEqual<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never
const CHANNEL_PARITY: AssertEqual<AcquisitionChannel, WireChannel> = true
void CHANNEL_PARITY

export function bindReferral(
  orgId: string,
  input: { code: string; channel: AcquisitionChannel; source: string | null },
): Promise<ReferralBindDecision> {
  return apiFetch<ReferralBindDecision>('/acquisition/referral-bind', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input.source ? input : { code: input.code, channel: input.channel }),
  })
}

type ReferralStateWire = paths['/api/acquisition/referral']['get']['responses'][200]['content']['application/json']

export type ReferralState = ReferralStateWire['data']

export function fetchReferralState(orgId: string): Promise<ReferralState> {
  return apiFetch<ReferralState>('/acquisition/referral', { orgId })
}

export const acquisitionKeys = {
  all: (orgId: string | null) => ['acquisition', orgId] as const,
  referral: (orgId: string | null) => ['acquisition', orgId, 'referral'] as const,
}
