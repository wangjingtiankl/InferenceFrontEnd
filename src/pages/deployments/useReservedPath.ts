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
  setModelId: (id: string) => void
  setVersionId: (id: string) => void
}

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
  const [reservedDuration, setReservedDuration] = useState<ReservedDuration>('day')
  const [usage, setUsage] = useState<ReservedUsage>(RESERVED_LLM_USAGE_DEFAULT)

  const menuQ = useOrgQuery(
    deploymentsKeys.reservedOptions({ modelId, versionId }),
    (orgId) => fetchReservedOptions(orgId, { modelId, versionId }),
    { enabled: !!modelId.trim() && !!versionId.trim() },
  )
  const menu = menuQ.data ?? null

  const arm: ReservedMenuArm | null = useMemo(() => (menu ? reservedMenuArm(menu) : null), [menu])

  const effective = useMemo<ReservedDeclarationInput | null>(() => {
    if (!modelId.trim() || !versionId.trim()) return null
    if (!menu) return null
    const resolved = snapUsageFrom(menu, usage)
    if (!resolved) return null
    return toDeclaration(modelId.trim(), versionId.trim(), resolved)
  }, [menu, usage, modelId, versionId])

  const reservedMenuRefusal = useMemo<ReservedRefusalPacket | null>(() => {
    if (!menu || menu.speeds.length > 0) return null
    const reasons = menu.reasons ?? []
    const alternatives = menu.alternatives ?? []
    if (reasons.length === 0 && alternatives.length === 0) return null
    return { reasons, alternatives }
  }, [menu])

  const quoteM = useOrgMutation(
    (orgId: string, declaration: ReservedDeclarationInput) => quoteReservedEndpoint(orgId, declaration),
    {
      onSuccess: (quote) => {
        if (!quote.sellable) return
        const offered = quote.tiers.filter((tier) => tier.availability !== 'unavailable')
        if (!offered.some((tier) => tier.duration === reservedDuration)) {
          const first = offered[0]
          if (first) setReservedDuration(first.duration)
        }
      },
    },
  )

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

  const priced = quoteM.variables
  const reservedQuote: ReservedQuote | null =
    quoteM.data && priced && effective && sameDeclaration(priced, effective) ? quoteM.data : null

  const reservedSellable: ReservedSellableQuote | null =
    reservedQuote && reservedQuote.sellable && !reservedMenuRefusal ? reservedQuote : null
  const reservedRefusal: ReservedUnsellableQuote | null =
    reservedQuote && !reservedQuote.sellable ? reservedQuote : null

  const fallbackUsage = arm === 'speech' ? RESERVED_SPEECH_USAGE_DEFAULT : RESERVED_LLM_USAGE_DEFAULT
  const usageForArm: ReservedUsage =
    arm === null || (arm === 'speech') === isSpeechUsage(usage) ? usage : fallbackUsage
  const shown: ReservedUsage = effective ?? usageForArm

  const baseForArm = (u: ReservedUsage): ReservedUsage =>
    arm === null || (arm === 'speech') === isSpeechUsage(u)
      ? u
      : arm === 'speech'
        ? RESERVED_SPEECH_USAGE_DEFAULT
        : RESERVED_LLM_USAGE_DEFAULT
  const tokenBase = (u: ReservedUsage): ReservedLlmUsage => (isSpeechUsage(u) ? RESERVED_LLM_USAGE_DEFAULT : u)
  const speechBase = (u: ReservedUsage): ReservedSpeechUsage => (isSpeechUsage(u) ? u : RESERVED_SPEECH_USAGE_DEFAULT)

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
    reservedMenuError: menuQ.error ? explainError(menuQ.error, { scope: 'deployments', t, fallback: t('deployments.error.reservedOptionsFailed') }).message : null,
    reservedMenuRetry: () => { void menuQ.refetch() },
    reservedMenuRefusal,
    reservedQuote,
    reservedSellable,
    reservedRefusal,
    reservedQuoteErr: quoteM.error ? explainError(quoteM.error, { scope: 'deployments', t, fallback: t('deployments.error.reservedQuoteFailed') }).message : null,
    reservedQuoteLoading: quoteM.isPending,
    adoptAlternative,
  }
}
