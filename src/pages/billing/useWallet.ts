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
import { SK } from '@/lib/storageKeys'

const TOPUP_POLL_MS = 5000
const TOPUP_POLL_WINDOW_MS = 3 * 60_000

export const TOPUP_MIN_CENTS = 1_000
export const TOPUP_MAX_CENTS = 5_000_000

export interface TopupPrefill {
  requestedCents: number
  cents: number
  clamped: boolean
}

export function parseTopupPrefill(raw: string | null): TopupPrefill | null {
  if (raw == null || !/^\d+(\.\d+)?$/.test(raw)) return null
  const yuan = Number(raw)
  if (!Number.isFinite(yuan) || yuan <= 0) return null
  const requestedCents = Math.round(yuan * 100)
  const cents = Math.min(Math.max(requestedCents, TOPUP_MIN_CENTS), TOPUP_MAX_CENTS)
  return { requestedCents, cents, clamped: cents !== requestedCents }
}

export function safeCheckoutTarget(raw: string): string | null {
  const relative = toConsolePath(raw)
  if (relative) return relative
  try {
    return new URL(raw).protocol === 'https:' ? raw : null
  } catch {
    return null
  }
}

export function useWallet() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const topupFlow = searchParams.get('topup')
  const topupPrefill = parseTopupPrefill(topupFlow)
  const topupCents = topupPrefill?.cents
  const [pollDeadline, setPollDeadline] = useState<number | null>(null)
  const [customYuan, setCustomYuan] = useState(() => (topupPrefill ? String(topupPrefill.cents / 100) : ''))

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external system; an effect is the documented way to sync it
    if (topupCents != null) setCustomYuan(String(topupCents / 100))
  }, [topupCents])

  const balance = useOrgQuery(contractsKeys.balance, (orgId) => fetchBalance(orgId), {
    pollMs: TOPUP_POLL_MS,
    pollWhile: () => pollDeadline != null && Date.now() < pollDeadline,
  })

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

  const [pollExpiredTick, setPollExpiredTick] = useState(false)
  useEffect(() => {
    if (pollDeadline == null) {
      // oxlint-disable-next-line react/set-state-in-effect -- the tick only follows the deadline state
      setPollExpiredTick(false)
      return
    }
    const ms = pollDeadline - Date.now()
    if (ms <= 0) {
      setPollExpiredTick(true)
      return
    }
    const id = setTimeout(() => setPollExpiredTick(true), ms)
    return () => clearTimeout(id)
  }, [pollDeadline])

  const seenBalance = balance.data?.balance?.balanceCents
  useEffect(() => {
    if (topupFlow !== 'success' || seenBalance == null) return
    let baseline = 0
    try {
      const raw = window.sessionStorage.getItem(SK.topupBaselineCents)
      if (raw != null && Number.isFinite(Number(raw))) baseline = Number(raw)
    } catch {
    }
    if (seenBalance > baseline) {
      try {
        window.sessionStorage.removeItem(SK.topupBaselineCents)
      } catch {
      }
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
        const target = safeCheckoutTarget(checkout.url)
        if (!target) {
          toast({ variant: 'error', title: t('billing.wallet.topupFailed') })
          return
        }
        try {
          window.sessionStorage.setItem(SK.topupBaselineCents, String(balance.data?.balance?.balanceCents ?? 0))
        } catch {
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

  const customCents = (() => {
    const n = Number(customYuan)
    if (!Number.isFinite(n) || n <= 0) return null
    const cents = Math.round(n * 100)
    return cents >= TOPUP_MIN_CENTS && cents <= TOPUP_MAX_CENTS ? cents : null
  })()

  // oxlint-disable-next-line react/purity -- the poll window expires on wall-clock time, which is the point
  const pollExpired = pollDeadline != null && (pollExpiredTick || Date.now() >= pollDeadline)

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
