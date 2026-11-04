// useReservedPath — the RESERVED path's menu, declaration and quote (ADR-0052).
//
// The reserved path is REQUIREMENT IN, PACKAGE OUT: the buyer states three
// usage numbers, the platform solves the arrangement and prices it. Three
// pieces live here:
//
//  1. The MENU (ADR-0052 §#51) — what the platform can actually back for the
//     chosen model version. It is solved by the same inverse the quote runs,
//     so every rung the console offers is a rung the quote can price.
//  2. The DECLARATION — the buyer's choice, snapped onto the menu's rungs.
//  3. The QUOTE — the four prices, re-solved on EVERY change of the
//     declaration (§#51: the quote runs on every change).
//
// A refusal is a BODY, not an error: it carries the named reasons and the
// counterfactuals that would sell, and the buyer stays on the declaration
// step.
//
// No machine fact crosses this boundary: the request names the model, the
// version and the three usage numbers, and nothing else. The served
// arithmetic is the platform's choice (ADR-0052 decision 6) — the buyer
// never names it.
//
// Org scoping is the store's, not this hook's: useOrgQuery/useOrgMutation
// inject the active org into their fetchers, so the hook takes no orgId —
// a passed-in one would only shadow the injection.
import { useEffect, useMemo, useState } from 'react'
import type { TranslateFn } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgMutation, useOrgQuery } from '@/lib/queries'
import { deploymentsKeys } from '@/lib/resources/deployments'
import {
  fetchReservedOptions,
  quoteReservedEndpoint,
  type ReservedAlternative,
  type ReservedDeclarationInput,
  type ReservedDuration,
  type ReservedQuote,
  type ReservedRefusalPacket,
  type ReservedSellableQuote,
  type ReservedUnsellableQuote,
} from '@/lib/resources/reservedEndpoints'
import { snapUsageFrom, type ReservedUsage } from '@/lib/reservedMenu'

export type UseReservedPathArgs = {
  modelId: string
  versionId: string
  t: TranslateFn
  /** The wizard's raw model/version setters. A counterfactual may name a
   *  different version, and the quote that comes back must survive that
   *  write — so the wizard's select handlers (which reset the version) are
   *  deliberately not used here. */
  setModelId: (id: string) => void
  setVersionId: (id: string) => void
}

export function useReservedPath({ modelId, versionId, t, setModelId, setVersionId }: UseReservedPathArgs) {
  const [reservedDuration, setReservedDuration] = useState<ReservedDuration>('week')
  const [usage, setUsage] = useState<ReservedUsage>({ speedTps: 64, contextLength: 8192, peakConcurrency: 8 })

  // The MENU: what the platform can back for this model version. It is the
  // source of the rungs the declaration is drawn from — the console never
  // offers a rung the platform has not published.
  const menuQ = useOrgQuery(
    deploymentsKeys.reservedOptions({ modelId, versionId }),
    (orgId) => fetchReservedOptions(orgId, { modelId, versionId }),
    { enabled: !!modelId.trim() && !!versionId.trim() },
  )
  const menu = menuQ.data ?? null

  // The EFFECTIVE declaration — the buyer's choice snapped onto the menu's
  // rungs. It is null until the menu has arrived: the menu IS the
  // declaration's source, so nothing is declared before it lands.
  //
  // An EMPTY menu leaves it null too: the platform cannot back this version
  // at all, so there is no rung to declare and NOTHING TO QUOTE (ADR-0052
  // §#60). The menu's own refusal packet is the answer — it names the
  // reasons and hands over the counterfactuals that would sell.
  const effective = useMemo<ReservedDeclarationInput | null>(() => {
    if (!modelId.trim() || !versionId.trim()) return null
    if (!menu) return null
    if (menu.speeds.length === 0) return null
    const resolved = snapUsageFrom(menu, usage) ?? usage
    return {
      modelId: modelId.trim(),
      versionId: versionId.trim(),
      speedTps: resolved.speedTps,
      contextLength: resolved.contextLength,
      peakConcurrency: resolved.peakConcurrency,
    }
  }, [menu, usage, modelId, versionId])

  // The menu's REFUSAL PACKET — present only when the menu came back empty.
  // It is the platform's rendering of the refusal, so the console draws it
  // rather than composing one from its own rules (ADR-0052 §#60).
  const reservedMenuRefusal = useMemo<ReservedRefusalPacket | null>(() => {
    if (!menu || menu.speeds.length > 0) return null
    const reasons = menu.reasons ?? []
    const alternatives = menu.alternatives ?? []
    if (reasons.length === 0 && alternatives.length === 0) return null
    return { reasons, alternatives }
  }, [menu])

  // The QUOTE. It is a mutation, not a query: a quote is a priced promise
  // with a life of its own (a handle, an expiry), and the console may hold
  // exactly one at a time.
  const quoteM = useOrgMutation(
    (orgId: string, declaration: ReservedDeclarationInput) => quoteReservedEndpoint(orgId, declaration),
    {
      onSuccess: (quote) => {
        if (!quote.sellable) return
        // Keep the selected window buyable: when the chosen tier is not on
        // offer, fall back to the first tier that is.
        const offered = quote.tiers.filter((tier) => tier.availability !== 'unavailable')
        if (!offered.some((tier) => tier.duration === reservedDuration)) {
          const first = offered[0]
          if (first) setReservedDuration(first.duration)
        }
      },
    },
  )

  // The quote FOLLOWS the declaration: every change re-solves it (§#51).
  const { mutate: requestQuote } = quoteM
  const effModelId = effective?.modelId ?? ''
  const effVersionId = effective?.versionId ?? ''
  const effSpeed = effective?.speedTps ?? 0
  const effContext = effective?.contextLength ?? 0
  const effConcurrency = effective?.peakConcurrency ?? 0

  useEffect(() => {
    if (!effModelId || !effVersionId || !effSpeed) return
    requestQuote({
      modelId: effModelId,
      versionId: effVersionId,
      speedTps: effSpeed,
      contextLength: effContext,
      peakConcurrency: effConcurrency,
    })
  }, [effModelId, effVersionId, effSpeed, effContext, effConcurrency, requestQuote])

  // The quote that belongs to the CURRENT declaration. The mutation carries
  // the declaration it priced, so a quote solved for an older declaration is
  // dropped — a stale handle can never be bought.
  const priced = quoteM.variables
  const reservedQuote: ReservedQuote | null =
    quoteM.data &&
    priced &&
    priced.modelId === effective?.modelId &&
    priced.versionId === effective?.versionId &&
    priced.speedTps === effective?.speedTps &&
    priced.contextLength === effective?.contextLength &&
    priced.peakConcurrency === effective?.peakConcurrency
      ? quoteM.data
      : null

  // A refusal is not a quote you can buy: only a SELLABLE quote opens the
  // purchase step.
  const reservedSellable: ReservedSellableQuote | null =
    reservedQuote && reservedQuote.sellable ? reservedQuote : null
  const reservedRefusal: ReservedUnsellableQuote | null =
    reservedQuote && !reservedQuote.sellable ? reservedQuote : null

  // The buyer's choice, snapped onto the rungs the platform published: the
  // console shows the rung it will be sold, not the number it asked for.
  const shown: ReservedUsage = effective
    ? {
        speedTps: effective.speedTps,
        contextLength: effective.contextLength,
        peakConcurrency: effective.peakConcurrency,
      }
    : usage

  /**
   * Move one dimension and re-snap the others onto the menu: the context a
   * speed can carry is not the context another speed can carry.
   */
  function applyUsage(change: Partial<ReservedUsage>) {
    setUsage((prev) => (menu ? snapUsageFrom(menu, prev, change) ?? { ...prev, ...change } : { ...prev, ...change }))
  }
  const setReservedSpeedTps = (v: number) => applyUsage({ speedTps: v })
  const setReservedContextLength = (v: number) => applyUsage({ contextLength: v })
  const setReservedConcurrency = (v: number) => applyUsage({ peakConcurrency: v })

  /**
   * Adopt a counterfactual. The alternative's `params` are a COMPLETE
   * declaration: they REPLACE the whole declaration, and the quote is
   * re-solved against them by the effect above — never a client-side tweak
   * of the numbers the buyer picked.
   */
  function adoptAlternative(alternative: ReservedAlternative) {
    const params = alternative.params
    setModelId(params.modelId)
    setVersionId(params.versionId)
    setUsage({
      speedTps: params.speedTps,
      contextLength: params.contextLength,
      peakConcurrency: params.peakConcurrency,
    })
  }

  return {
    reservedDuration,
    setReservedDuration,
    reservedSpeedTps: shown.speedTps,
    setReservedSpeedTps,
    reservedContextLength: shown.contextLength,
    setReservedContextLength,
    reservedConcurrency: shown.peakConcurrency,
    setReservedConcurrency,
    reservedMenu: menu,
    reservedMenuLoading: menuQ.isLoading,
    // gh #75 — a real error (the product-boundary 422) goes through the
    // taxonomy so its mapped copy reaches the screen; an unmapped code keeps
    // `code: message` via explainError's own fallback.
    reservedMenuError: menuQ.error ? explainError(menuQ.error, { scope: 'deployments', t, fallback: t('deployments.error.reservedOptionsFailed') }).message : null,
    reservedMenuRefusal,
    reservedQuote,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr: quoteM.error ? explainError(quoteM.error, { scope: 'deployments', t, fallback: t('deployments.error.reservedQuoteFailed') }).message : null,
    reservedQuoteLoading: quoteM.isPending,
    adoptAlternative,
  }
}
