// useReservedQuote — the RESERVED path's declaration and quote (ADR-0052).
//
// The reserved path is REQUIREMENT IN, PACKAGE OUT: the buyer states four
// usage numbers, the platform solves the arrangement and prices it, and the
// answer is a discriminated union on `sellable`. A refusal is a BODY, not an
// error — it carries the named reasons and the counterfactuals that would
// sell, and the buyer stays on the declaration step.
//
// No machine fact crosses this boundary: the request names the model, the
// version and the three usage numbers, and nothing else. The served
// arithmetic is the platform's choice (ADR-0052 decision 6) — the buyer
// never names it.
import { useState } from 'react'
import { formatApiError, type TranslateFn } from '@/lib/api'
import {
  quoteReservedEndpoint,
  type ReservedAlternative,
  type ReservedDeclarationInput,
  type ReservedDuration,
  type ReservedQuote,
  type ReservedSellableQuote,
  type ReservedUnsellableQuote,
} from '@/lib/resources/reservedEndpoints'

export type UseReservedQuoteArgs = {
  /** The active org — the quote is org-scoped. */
  orgId: string | null
  modelId: string
  versionId: string
  t: TranslateFn
  /** The wizard's raw model/version setters. A counterfactual may name a
   *  different version, and the quote that comes back must survive that
   *  write — so the wizard's select handlers (which drop a stale quote) are
   *  deliberately not used here. */
  setModelId: (id: string) => void
  setVersionId: (id: string) => void
}

export function useReservedQuote({ orgId, modelId, versionId, t, setModelId, setVersionId }: UseReservedQuoteArgs) {
  const [reservedDuration, setReservedDuration] = useState<ReservedDuration>('week')
  const [reservedSpeedTps, setReservedSpeedTpsRaw] = useState(64)
  const [reservedContextLength, setReservedContextLengthRaw] = useState(8192)
  const [reservedConcurrency, setReservedConcurrencyRaw] = useState(8)
  const [reservedQuote, setReservedQuote] = useState<ReservedQuote | null>(null)
  const [reservedQuoteErr, setReservedQuoteErr] = useState<string | null>(null)
  const [reservedQuoteLoading, setReservedQuoteLoading] = useState(false)

  // Changing the declaration INVALIDATES the quote: the prices were solved
  // for the old rungs, and buying the old handle would deliver the old
  // promise while the form shows the new one. A stale quote must never be
  // purchasable, so every setter drops it.
  function invalidateReservedQuote() {
    setReservedQuote(null)
    setReservedQuoteErr(null)
  }
  const setReservedSpeedTps = (v: number) => {
    invalidateReservedQuote()
    setReservedSpeedTpsRaw(v)
  }
  const setReservedContextLength = (v: number) => {
    invalidateReservedQuote()
    setReservedContextLengthRaw(v)
  }
  const setReservedConcurrency = (v: number) => {
    invalidateReservedQuote()
    setReservedConcurrencyRaw(v)
  }

  // A refusal is not a quote you can buy: only a SELLABLE quote opens the
  // purchase step.
  const reservedSellable: ReservedSellableQuote | null =
    reservedQuote && reservedQuote.sellable ? reservedQuote : null
  const reservedRefusal: ReservedUnsellableQuote | null =
    reservedQuote && !reservedQuote.sellable ? reservedQuote : null

  /**
   * Ask the platform to price this declaration.
   *
   * The answer is ALWAYS 200: a refusal is a body carrying the named reasons
   * and the counterfactuals, not an error — so it is kept and rendered
   * instead of being flattened into one error string. The quote comes back
   * to the caller so it can act on the answer.
   */
  async function requestReservedQuote(declaration?: ReservedDeclarationInput): Promise<ReservedQuote | null> {
    if (!orgId) {
      setReservedQuoteErr(t('deployments.error.selectOrg'))
      return null
    }
    const input: ReservedDeclarationInput = declaration ?? {
      modelId: modelId.trim(),
      versionId: versionId.trim(),
      speedTps: reservedSpeedTps,
      contextLength: reservedContextLength,
      peakConcurrency: reservedConcurrency,
    }
    if (!input.modelId || !input.versionId) {
      setReservedQuoteErr(t('deployments.error.needIds'))
      return null
    }
    setReservedQuoteErr(null)
    setReservedQuoteLoading(true)
    try {
      const quote = await quoteReservedEndpoint(orgId, input)
      setReservedQuote(quote)
      if (quote.sellable) {
        // Keep the selected window buyable: when the chosen tier is not on
        // offer, fall back to the first tier that is.
        const offered = quote.tiers.filter((tier) => tier.availability !== 'unavailable')
        if (!offered.some((tier) => tier.duration === reservedDuration)) {
          const first = offered[0]
          if (first) setReservedDuration(first.duration)
        }
      }
      return quote
    } catch (e) {
      setReservedQuote(null)
      setReservedQuoteErr(formatApiError(e, t('deployments.error.reservedQuoteFailed')))
      return null
    } finally {
      setReservedQuoteLoading(false)
    }
  }

  /**
   * Adopt a counterfactual. The alternative's `params` are a COMPLETE
   * declaration: they REPLACE the whole declaration and the quote is
   * re-solved against them — never a client-side tweak of the numbers the
   * buyer typed.
   */
  async function adoptAlternative(alternative: ReservedAlternative): Promise<ReservedQuote | null> {
    const params = alternative.params
    setModelId(params.modelId)
    setVersionId(params.versionId)
    setReservedSpeedTpsRaw(params.speedTps)
    setReservedContextLengthRaw(params.contextLength)
    setReservedConcurrencyRaw(params.peakConcurrency)
    invalidateReservedQuote()
    return requestReservedQuote(params)
  }

  return {
    reservedDuration,
    setReservedDuration,
    reservedSpeedTps,
    setReservedSpeedTps,
    reservedContextLength,
    setReservedContextLength,
    reservedConcurrency,
    setReservedConcurrency,
    reservedQuote,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr,
    reservedQuoteLoading,
    invalidateReservedQuote,
    requestReservedQuote,
    adoptAlternative,
  }
}
