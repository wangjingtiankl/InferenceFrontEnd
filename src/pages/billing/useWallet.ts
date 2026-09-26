import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { useToast } from '@/components/ui/toast'
import { fetchWalletBalance, createWalletTopup, billingKeys } from '@/lib/resources/billing'

const TOPUP_POLL_MS = 5000
const TOPUP_POLL_WINDOW_MS = 3 * 60_000

/** Single top-up bounds, in cents — the SAME window POST /billing/topup
 *  enforces server-side (¥10..¥50,000). The custom form and a `?topup=` deep
 *  link are both held to it here, so neither can hand the cashier an amount
 *  the API will refuse. */
export const TOPUP_MIN_CENTS = 1_000
export const TOPUP_MAX_CENTS = 5_000_000

/** A `?topup=<amount>` deep link (the refill reminder's action) resolved to a
 *  usable pre-fill. */
export interface TopupPrefill {
  /** The shortfall the link named, in cents — may sit outside the window. */
  requestedCents: number
  /** What the form is actually filled with, in cents (always inside it). */
  cents: number
  /** True when the request was outside the window and had to be clamped. */
  clamped: boolean
}

/**
 * Resolve the `?topup=` query value into a pre-fill, or null for "no pre-fill".
 *
 * The SAME param already carries the Alipay return flow's `success`/`cancel`
 * sentinels, so only a positive plain number counts as a pre-fill; sentinels,
 * junk and absence all leave the manual form exactly as it was.
 *
 * A shortfall outside the top-up window is CLAMPED rather than passed through:
 * the reminder names what the cycle needs, which can legitimately sit below the
 * ¥10 minimum or above the ¥50,000 maximum, and a link that preselects an
 * amount the cashier refuses is not an action. `clamped` is returned so the
 * wallet can say out loud that it adjusted the figure instead of quietly
 * showing a number the notice never asked for.
 */
export function parseTopupPrefill(raw: string | null): TopupPrefill | null {
  if (raw == null || !/^\d+(\.\d+)?$/.test(raw)) return null
  const yuan = Number(raw)
  if (!Number.isFinite(yuan) || yuan <= 0) return null
  const requestedCents = Math.round(yuan * 100)
  const cents = Math.min(Math.max(requestedCents, TOPUP_MIN_CENTS), TOPUP_MAX_CENTS)
  return { requestedCents, cents, clamped: cents !== requestedCents }
}

/**
 * PAYG wallet — pooled prepaid usage balance (GET /balances) + Alipay top-up
 * checkout (POST /billing/topup). The only funding instrument on the customer
 * side (ADR-0036 decision 5): no subscription, no platform fee.
 * `?topup=success` return flow polls the balance until the reconcile sweep
 * credits it (~60s cadence server-side).
 *
 * `?topup=<amount>` (a positive plain number) is the refill reminder's action:
 * the shortfall in yuan, pre-filled into the custom-amount field — clamped to
 * this page's own top-up window, with the clamp stated in the UI.
 */
export function useWallet() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const topupFlow = searchParams.get('topup')
  // The refill reminder's action arrives as `?topup=<shortfall in yuan>`; the
  // return flow's `success`/`cancel` sentinels share the param and resolve to
  // null here (see parseTopupPrefill).
  const topupPrefill = parseTopupPrefill(topupFlow)
  const [pollDeadline, setPollDeadline] = useState<number | null>(null)
  const [customYuan, setCustomYuan] = useState(() => (topupPrefill ? String(topupPrefill.cents / 100) : ''))

  // A second deep link landing on the mounted page (or the param being added
  // to it) re-fills the field. The param is never auto-paid: it only selects an
  // amount, and paying stays the customer's own click.
  useEffect(() => {
    if (topupPrefill) setCustomYuan(String(topupPrefill.cents / 100))
  }, [topupFlow])

  const balance = useOrgQuery(billingKeys.wallet, (orgId) => fetchWalletBalance(orgId), {
    pollMs: TOPUP_POLL_MS,
    pollWhile: () => pollDeadline != null && Date.now() < pollDeadline,
  })

  useEffect(() => {
    if (topupFlow === 'success') setPollDeadline((prev) => prev ?? Date.now() + TOPUP_POLL_WINDOW_MS)
    else if (topupFlow === 'cancel') {
      toast({ variant: 'info', title: t('billing.wallet.topupCanceled') })
      setSearchParams({}, { replace: true })
    } else setPollDeadline(null)
  }, [topupFlow, toast, setSearchParams, t])

  // When a top-up credit lands mid-poll, close the flow with a toast.
  const seenBalance = balance.data?.balance?.balanceCents
  useEffect(() => {
    if (topupFlow === 'success' && seenBalance != null && seenBalance > 0) {
      toast({ variant: 'success', title: t('billing.wallet.topupSuccess') })
      setPollDeadline(null)
      setSearchParams({}, { replace: true })
    }
  }, [topupFlow, seenBalance, toast, setSearchParams, t])

  const topup = useOrgMutation(
    (orgId, amountCents: number) =>
      createWalletTopup(orgId, {
        amountCents,
        successUrl: `${window.location.origin}/billing?topup=success`,
        cancelUrl: `${window.location.origin}/billing?topup=cancel`,
      }),
    {
      onSuccess: ({ checkout }) => {
        toast({ variant: 'success', title: t('billing.wallet.redirecting') })
        window.location.assign(checkout.url)
      },
      onError: (e) => {
        const msg = formatApiError(e, t('billing.wallet.topupFailed'))
        toast({ variant: 'error', title: t('billing.wallet.topupFailed'), description: msg })
      },
    },
  )

  /** Custom amount in yuan → integer cents; null when unparsable/out of bounds. */
  const customCents = (() => {
    const n = Number(customYuan)
    if (!Number.isFinite(n) || n <= 0) return null
    const cents = Math.round(n * 100)
    return cents >= TOPUP_MIN_CENTS && cents <= TOPUP_MAX_CENTS ? cents : null
  })()

  const pollExpired = pollDeadline != null && Date.now() >= pollDeadline

  return {
    activeOrgId,
    topupFlow,
    topupPrefill,
    balance,
    balanceCents: balance.data?.balance?.balanceCents ?? null,
    grantCents: balance.data?.grantCents ?? 0,
    receivableCents: balance.data?.receivableCents ?? 0,
    topup,
    customYuan,
    setCustomYuan,
    customCents,
    pollExpired,
    refetch: balance.refetch,
    invalidate: () => {
      if (activeOrgId) void qc.invalidateQueries({ queryKey: billingKeys.wallet(activeOrgId) })
    },
  }
}
