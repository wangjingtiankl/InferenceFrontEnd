// useReservedPath — the RESERVED path's menu, declaration and quote (ADR-0052).
//
// The reserved path is REQUIREMENT IN, PACKAGE OUT: the buyer states its
// usage numbers, the platform solves the arrangement and prices it. The usage
// numbers are ARM-SHAPED (ADR-0084): a token version takes (speed, context,
// concurrency), a speech version (RTF, concurrency). The arm is the version's
// own fact — the console learns it from the MENU (a speech rung has no
// `contexts`; plan Appendix A.1) and never lets the request choose.
//
// Three pieces live here:
//
//  1. The MENU (ADR-0052 §#51) — what the platform can actually back for the
//     chosen model version. It is solved by the same inverse the quote runs,
//     so every rung the console offers is a rung the quote can price.
//  2. The DECLARATION — the buyer's choice, snapped onto the menu's rungs.
//  3. The QUOTE — the prices, re-solved on EVERY change of the declaration
//     (§#51: the quote runs on every change).
//
// A refusal is a BODY, not an error: it carries the named reasons and the
// counterfactuals that would sell, and the buyer stays on the declaration
// step.
//
// No machine fact crosses this boundary: the request names the model, the
// version and the usage numbers, and nothing else. The served arithmetic is
// the platform's choice (ADR-0052 decision 6) — the buyer never names it.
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
import {
  isSpeechUsage,
  reservedMenuArm,
  snapUsageFrom,
  RESERVED_LLM_USAGE_DEFAULT,
  RESERVED_SPEECH_USAGE_DEFAULT,
  type ReservedLlmUsage,
  type ReservedMenuArm,
  type ReservedSpeechUsage,
  type ReservedUsage,
} from '@/lib/reservedMenu'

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

/** The declaration the hook currently holds — usage plus the ids it prices. */
function toDeclaration(modelId: string, versionId: string, usage: ReservedUsage): ReservedDeclarationInput {
  return isSpeechUsage(usage)
    ? { modelId, versionId, speedRtf: usage.speedRtf, peakConcurrency: usage.peakConcurrency }
    : {
        modelId,
        versionId,
        speedTps: usage.speedTps,
        contextLength: usage.contextLength,
        peakConcurrency: usage.peakConcurrency,
      }
}

/** The same declaration in the arm's own units — the stale-quote guard. */
function sameDeclaration(priced: ReservedDeclarationInput, effective: ReservedDeclarationInput): boolean {
  if (priced.modelId !== effective.modelId || priced.versionId !== effective.versionId) return false
  if ('speedTps' in priced && 'speedTps' in effective) {
    return (
      priced.speedTps === effective.speedTps &&
      priced.contextLength === effective.contextLength &&
      priced.peakConcurrency === effective.peakConcurrency
    )
  }
  if ('speedRtf' in priced && 'speedRtf' in effective) {
    return priced.speedRtf === effective.speedRtf && priced.peakConcurrency === effective.peakConcurrency
  }
  return false
}

export function useReservedPath({ modelId, versionId, t, setModelId, setVersionId }: UseReservedPathArgs) {
  const [reservedDuration, setReservedDuration] = useState<ReservedDuration>('week')
  const [usage, setUsage] = useState<ReservedUsage>(RESERVED_LLM_USAGE_DEFAULT)

  // The MENU: what the platform can back for this model version. It is the
  // source of the rungs the declaration is drawn from — the console never
  // offers a rung the platform has not published.
  const menuQ = useOrgQuery(
    deploymentsKeys.reservedOptions({ modelId, versionId }),
    (orgId) => fetchReservedOptions(orgId, { modelId, versionId }),
    { enabled: !!modelId.trim() && !!versionId.trim() },
  )
  const menu = menuQ.data ?? null

  // The arm is the MENU's wire shape (plan Appendix A.1). Null while the
  // menu loads and for an empty menu: neither publishes a rung.
  const arm: ReservedMenuArm | null = useMemo(() => (menu ? reservedMenuArm(menu) : null), [menu])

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
    const resolved = snapUsageFrom(menu, usage)
    if (!resolved) return null
    return toDeclaration(modelId.trim(), versionId.trim(), resolved)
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

  // The quote FOLLOWS the declaration: every change re-solves it (§#51). The
  // effect keys on the arm's own scalars, so a token quote is never re-fired
  // for a speech change (and the reverse).
  const { mutate: requestQuote } = quoteM
  const effModelId = effective?.modelId ?? ''
  const effVersionId = effective?.versionId ?? ''
  const effSpeedTps = effective && 'speedTps' in effective ? effective.speedTps : 0
  const effContext = effective && 'speedTps' in effective ? effective.contextLength : 0
  const effSpeedRtf = effective && 'speedRtf' in effective ? effective.speedRtf : 0
  const effConcurrency = effective?.peakConcurrency ?? 0

  useEffect(() => {
    if (!effModelId || !effVersionId) return
    if (effSpeedTps > 0) {
      requestQuote({
        modelId: effModelId,
        versionId: effVersionId,
        speedTps: effSpeedTps,
        contextLength: effContext,
        peakConcurrency: effConcurrency,
      })
    } else if (effSpeedRtf > 0) {
      requestQuote({
        modelId: effModelId,
        versionId: effVersionId,
        speedRtf: effSpeedRtf,
        peakConcurrency: effConcurrency,
      })
    }
  }, [effModelId, effVersionId, effSpeedTps, effContext, effSpeedRtf, effConcurrency, requestQuote])

  // The quote that belongs to the CURRENT declaration. The mutation carries
  // the declaration it priced, so a quote solved for an older declaration is
  // dropped — a stale handle can never be bought.
  const priced = quoteM.variables
  const reservedQuote: ReservedQuote | null =
    quoteM.data && priced && effective && sameDeclaration(priced, effective) ? quoteM.data : null

  // A refusal is not a quote you can buy: only a SELLABLE quote opens the
  // purchase step.
  const reservedSellable: ReservedSellableQuote | null =
    reservedQuote && reservedQuote.sellable ? reservedQuote : null
  const reservedRefusal: ReservedUnsellableQuote | null =
    reservedQuote && !reservedQuote.sellable ? reservedQuote : null

  // The buyer's choice, snapped onto the rungs the platform published: the
  // console shows the rung it will be sold, not the number it asked for. A
  // usage held from the other arm is replaced by that arm's default — the
  // declaration shown always matches the menu's arm.
  const fallbackUsage = arm === 'speech' ? RESERVED_SPEECH_USAGE_DEFAULT : RESERVED_LLM_USAGE_DEFAULT
  const usageForArm: ReservedUsage =
    arm === null || (arm === 'speech') === isSpeechUsage(usage) ? usage : fallbackUsage
  const shown: ReservedUsage = effective ?? usageForArm

  /** Take the previous usage of the menu's arm — a declaration kept across a
   *  version switch is re-seeded from the new arm's default. */
  const baseForArm = (u: ReservedUsage): ReservedUsage =>
    arm === null || (arm === 'speech') === isSpeechUsage(u)
      ? u
      : arm === 'speech'
        ? RESERVED_SPEECH_USAGE_DEFAULT
        : RESERVED_LLM_USAGE_DEFAULT
  const tokenBase = (u: ReservedUsage): ReservedLlmUsage => (isSpeechUsage(u) ? RESERVED_LLM_USAGE_DEFAULT : u)
  const speechBase = (u: ReservedUsage): ReservedSpeechUsage => (isSpeechUsage(u) ? u : RESERVED_SPEECH_USAGE_DEFAULT)

  /** Apply one field to the PREVIOUS declaration and snap it onto the menu.
   *  The updater form matters: several setters may fire in one React batch
   *  (a screen setting speed, context and concurrency together), and each
   *  must build on the value the previous one left behind. */
  function commitUsage(change: (base: ReservedUsage) => ReservedUsage) {
    setUsage((prev) => {
      const wanted = change(baseForArm(prev))
      return menu ? (snapUsageFrom(menu, wanted) ?? wanted) : wanted
    })
  }

  const setReservedSpeedTps = (v: number) => commitUsage((base) => ({ ...tokenBase(base), speedTps: v }))
  const setReservedContextLength = (v: number) => commitUsage((base) => ({ ...tokenBase(base), contextLength: v }))
  const setReservedSpeedRtf = (v: number) => commitUsage((base) => ({ ...speechBase(base), speedRtf: v }))
  const setReservedConcurrency = (v: number) => commitUsage((base) => ({ ...base, peakConcurrency: v }))

  /**
   * Adopt a counterfactual. The alternative's `params` are a COMPLETE
   * declaration: they REPLACE the whole declaration, and the quote is
   * re-solved against them by the effect above — never a client-side tweak
   * of the numbers the buyer picked. The arm of `params` is the arm the
   * other version published; the snap above re-reads it from the new menu.
   */
  function adoptAlternative(alternative: ReservedAlternative) {
    const params = alternative.params
    setModelId(params.modelId)
    setVersionId(params.versionId)
    setUsage(
      'speedTps' in params
        ? { speedTps: params.speedTps, contextLength: params.contextLength, peakConcurrency: params.peakConcurrency }
        : { speedRtf: params.speedRtf, peakConcurrency: params.peakConcurrency },
    )
  }

  return {
    reservedDuration,
    setReservedDuration,
    reservedArm: arm,
    reservedSpeedTps: 'speedTps' in shown ? shown.speedTps : 0,
    setReservedSpeedTps,
    reservedContextLength: 'speedTps' in shown ? shown.contextLength : 0,
    setReservedContextLength,
    reservedSpeedRtf: 'speedRtf' in shown ? shown.speedRtf : 0,
    setReservedSpeedRtf,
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
