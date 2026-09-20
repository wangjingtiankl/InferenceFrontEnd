import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { formatApiError } from '@/lib/api'
import { useToast } from '@/components/ui/toast'
import { fetchSubscription, createCheckoutSession, cancelSubscription, ALIPAY_PROVIDER, resolveCheckout, billingKeys, type CheckoutPlan } from '@/lib/resources/billing'
import { fetchCapabilities, observabilityKeys } from '@/lib/resources/observability'

const SUBSCRIPTION_POLL_MS = 5000
const SUBSCRIPTION_POLL_WINDOW_MS = 5 * 60_000

export function useSubscription() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const checkoutFlow = searchParams.get('checkout')
  const [pollDeadline, setPollDeadline] = useState<number | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const capabilities = useOrgQuery(observabilityKeys.capabilities, (orgId) => fetchCapabilities(orgId))
  // Absent/failed capabilities → assume alipay (the pre-discovery default);
  // an answered slot with neither alipay nor mock means checkout can't run.
  const paymentProviders = capabilities.data?.payment.providers ?? [ALIPAY_PROVIDER]
  const canCheckout = resolveCheckout(paymentProviders, 'payg') != null

  const subscription = useOrgQuery(billingKeys.subscription, (orgId) => fetchSubscription(orgId), {
    pollMs: SUBSCRIPTION_POLL_MS,
    // Bounded polling: only while the success flow is armed and not yet active.
    pollWhile: (data) =>
      pollDeadline != null && Date.now() < pollDeadline && !(data != null && data.status === 'active'),
  })

  const sub = subscription.data ?? null
  const subActive = sub != null && sub.status === 'active'

  // Arm the ~5-minute poll window when the success flow is present in the URL.
  useEffect(() => {
    if (checkoutFlow === 'success') setPollDeadline((prev) => prev ?? Date.now() + SUBSCRIPTION_POLL_WINDOW_MS)
    else setPollDeadline(null)
  }, [checkoutFlow])

  useEffect(() => {
    if (checkoutFlow === 'cancel') {
      toast({ variant: 'info', title: t('billing.subscription.checkoutCanceled') })
      setSearchParams({}, { replace: true })
    }
  }, [checkoutFlow, toast, setSearchParams, t])

  useEffect(() => {
    if (checkoutFlow === 'success' && subActive) {
      toast({ variant: 'success', title: t('billing.subscription.checkoutSuccess') })
      setPollDeadline(null)
      setSearchParams({}, { replace: true })
    }
  }, [checkoutFlow, subActive, toast, setSearchParams, t])

  const checkout = useOrgMutation(
    (orgId, plan: CheckoutPlan) => {
      const resolved = resolveCheckout(paymentProviders, plan)
      if (!resolved) return Promise.reject(new Error('no payment provider'))
      return createCheckoutSession(orgId, {
        priceId: resolved.priceId,
        provider: resolved.provider,
        successUrl: `${window.location.origin}/billing?checkout=success`,
        cancelUrl: `${window.location.origin}/billing?checkout=cancel`,
      })
    },
    {
      onSuccess: (session) => {
        toast({ variant: 'success', title: t('billing.subscription.redirecting') })
        window.location.assign(session.url)
      },
      onError: (e) => {
        const msg = formatApiError(e, t('billing.subscription.checkoutFailed'))
        toast({ variant: 'error', title: t('billing.subscription.checkoutFailed'), description: msg })
      },
    },
  )

  const cancel = useOrgMutation(
    (orgId) => cancelSubscription(orgId),
    {
      onSuccess: () => {
        setConfirmCancel(false)
        toast({ variant: 'success', title: t('billing.subscription.cancelSuccess') })
        if (activeOrgId) void qc.invalidateQueries({ queryKey: billingKeys.subscription(activeOrgId) })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('billing.subscription.cancelFailed'))
        toast({ variant: 'error', title: t('billing.subscription.cancelFailed'), description: msg })
      },
    },
  )

  const pollExpired = pollDeadline != null && Date.now() >= pollDeadline && !subActive

  return {
    activeOrgId,
    checkoutFlow,
    subscription,
    sub,
    subActive,
    canCheckout,
    checkout,
    cancel,
    confirmCancel,
    setConfirmCancel,
    pollExpired,
  }
}
