import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { toConsolePath } from '@/lib/consolePath'
import { useToast } from '@/components/ui/toast'
import { createWalletTopup } from '@/lib/resources/billing'
import { contractsKeys, fetchBalance, fetchBalanceEntries } from '@/lib/resources/contracts'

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
 * REACT-REDIRECT-001 (security spec): `checkout.url` (POST /billing/topup →
 * {checkout:{url}}) drives a full-page navigation in a money flow, so it is
 * the one response field held to a target allowlist before it may navigate.
 * Accepted: a console-relative path (same-origin by construction — what the
 * mock and in-page returns look like) or an absolute https: URL (the
 * production Alipay cashier). Everything else — javascript:/data:, cross-origin
 * cleartext, junk — is refused; the caller surfaces the top-up error instead
 * of navigating.
 */
export function safeCheckoutTarget(raw: string): string | null {
  const relative = toConsolePath(raw)
  if (relative) return relative
  try {
    return new URL(raw).protocol === 'https:' ? raw : null
  } catch {
    return null
  }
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
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const topupFlow = searchParams.get('topup')
  // The refill reminder's action arrives as `?topup=<shortfall in yuan>`; the
  // return flow's `success`/`cancel` sentinels share the param and resolve to
  // null here (see parseTopupPrefill).
  const topupPrefill = parseTopupPrefill(topupFlow)
  // The primitive, not the object: `parseTopupPrefill` returns a fresh object
  // every render, so depending on it would re-run the effect every render.
  const topupCents = topupPrefill?.cents
  const [pollDeadline, setPollDeadline] = useState<number | null>(null)
  const [customYuan, setCustomYuan] = useState(() => (topupPrefill ? String(topupPrefill.cents / 100) : ''))

  // A second deep link landing on the mounted page (or the param being added
  // to it) re-fills the field. The param is never auto-paid: it only selects an
  // amount, and paying stays the customer's own click.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external system; an effect is the documented way to sync it
    if (topupCents != null) setCustomYuan(String(topupCents / 100))
  }, [topupCents])

  // The shared balance cache domain — one owner (resources/contracts), one
  // entry for the wallet, the Contracts page and the Dashboard glance alike.
  const balance = useOrgQuery(contractsKeys.balance, (orgId) => fetchBalance(orgId), {
    pollMs: TOPUP_POLL_MS,
    pollWhile: () => pollDeadline != null && Date.now() < pollDeadline,
  })

  /** Clear only `topup` — the rest of the query string (?orgId= for one) is
   *  OrgRouteGate's, not this page's. Stable identity: the effects below take
   *  it as a dependency, and a fresh function each render would re-run them. */
  const clearTopupParam = useCallback(
    () =>
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        next.delete('topup')
        return next
      }, { replace: true }),
    [setSearchParams],
  )

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the return flow is an external system; an effect is the documented way to sync it
    if (topupFlow === 'success') setPollDeadline((prev) => prev ?? Date.now() + TOPUP_POLL_WINDOW_MS)
    else if (topupFlow === 'cancel') {
      toast({ variant: 'info', title: t('billing.wallet.topupCanceled') })
      clearTopupParam()
    } else setPollDeadline(null)
  }, [topupFlow, toast, setSearchParams, t, clearTopupParam])

  // When a top-up credit lands mid-poll, close the flow with a toast.
  const seenBalance = balance.data?.balance?.balanceCents
  useEffect(() => {
    if (topupFlow === 'success' && seenBalance != null && seenBalance > 0) {
      toast({ variant: 'success', title: t('billing.wallet.topupSuccess') })
      // oxlint-disable-next-line react/set-state-in-effect -- the poll window ends on data arriving, not on a render
      setPollDeadline(null)
      clearTopupParam()
    }
  }, [topupFlow, seenBalance, toast, setSearchParams, t, clearTopupParam])

  const topup = useOrgMutation(
    (orgId, amountCents: number) =>
      createWalletTopup(orgId, {
        amountCents,
        successUrl: `${window.location.origin}/billing?topup=success`,
        cancelUrl: `${window.location.origin}/billing?topup=cancel`,
      }),
    {
      onSuccess: ({ checkout }) => {
        // Target allowlist before navigate — see safeCheckoutTarget
        // (REACT-REDIRECT-001): a wire value that fails it surfaces as the
        // flow's error toast instead of moving the paying user.
        const target = safeCheckoutTarget(checkout.url)
        if (!target) {
          toast({ variant: 'error', title: t('billing.wallet.topupFailed') })
          return
        }
        toast({ variant: 'success', title: t('billing.wallet.redirecting') })
        window.location.assign(target)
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

  // oxlint-disable-next-line react/purity -- the poll window expires on wall-clock time, which is the point
  const pollExpired = pollDeadline != null && Date.now() >= pollDeadline

  // Projected runway (frontend-contract §8.1): the balance is the spending
  // cap, so the retention figure is hours-left-at-current-burn. Burn = this
  // balance's own ledger debits over the trailing 24h — the only figure that
  // covers inference/training/storage/eval alike. No debits in the window →
  // no burn → no runway claim (an infinite runway is not a number).
  const balanceId = balance.data?.balance?.id
  const entries = useOrgQuery(
    contractsKeys.entries(balanceId ?? 'none'),
    (orgId) => fetchBalanceEntries(orgId, balanceId ?? ''),
    { enabled: !!balanceId },
  )
  const runwayHours = (() => {
    const burnCents = (entries.data ?? [])
      .filter(
        (en) =>
          en.direction === 'debit' &&
          // oxlint-disable-next-line react/purity -- the burn window is a trailing 24h, so it must read the clock
          Date.now() - new Date(en.createdAt).getTime() < 24 * 3600_000,
      )
      .reduce((sum, en) => sum + en.amountCents, 0)
    if (burnCents <= 0) return null
    const drawable = (balance.data?.balance?.balanceCents ?? 0) + (balance.data?.grantCents ?? 0)
    return drawable / (burnCents / 24)
  })()

  return {
    activeOrgId,
    topupFlow,
    topupPrefill,
    balance,
    balanceCents: balance.data?.balance?.balanceCents ?? null,
    grantCents: balance.data?.grantCents ?? 0,
    runwayHours,
    topup,
    customYuan,
    setCustomYuan,
    customCents,
    pollExpired,
    refetch: balance.refetch,
  }
}
