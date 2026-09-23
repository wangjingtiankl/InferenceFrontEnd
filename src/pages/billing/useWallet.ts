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

/**
 * PAYG wallet — pooled prepaid usage balance (GET /balances) + Alipay top-up
 * checkout (POST /billing/topup). Distinct from the monthly subscription:
 * the subscription is the platform fee, the wallet funds metered usage.
 * `?topup=success` return flow polls the balance until the reconcile sweep
 * credits it (~60s cadence server-side).
 */
export function useWallet() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const topupFlow = searchParams.get('topup')
  const [pollDeadline, setPollDeadline] = useState<number | null>(null)
  const [customYuan, setCustomYuan] = useState('')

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
    return cents >= 1_000 && cents <= 5_000_000 ? cents : null
  })()

  const pollExpired = pollDeadline != null && Date.now() >= pollDeadline

  return {
    activeOrgId,
    topupFlow,
    balance,
    balanceCents: balance.data?.balance?.balanceCents ?? null,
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
