import type { ReservedMenu } from '@/lib/resources/reservedEndpoints'

export type ReservedLlmUsage = {
  speedTps: number
  contextLength: number
  peakConcurrency: number
}

export type ReservedSpeechUsage = {
  speedRtf: number
  peakConcurrency: number
}

export type ReservedUsage = ReservedLlmUsage | ReservedSpeechUsage

export function isSpeechUsage(usage: ReservedUsage): usage is ReservedSpeechUsage {
  return 'speedRtf' in usage
}

export const RESERVED_LLM_USAGE_DEFAULT: ReservedLlmUsage = { speedTps: 8, contextLength: 1024, peakConcurrency: 1 }
export const RESERVED_SPEECH_USAGE_DEFAULT: ReservedSpeechUsage = { speedRtf: 1, peakConcurrency: 1 }

export type ReservedMenuArm = 'llm' | 'speech'

export function reservedMenuArm(menu: ReservedMenu): ReservedMenuArm | null {
  const first = menu.speeds[0]
  if (!first) return null
  return 'contexts' in first ? 'llm' : 'speech'
}

function nearestRung(options: readonly number[], wanted: number): number | null {
  const above = options.find((option) => option >= wanted)
  if (above !== undefined) return above
  return options[options.length - 1] ?? null
}

export function menuSpeeds(menu: ReservedMenu): number[] {
  return menu.speeds
    .flatMap((speed) => ('speedTps' in speed ? [speed.speedTps] : []))
    .sort((a, b) => a - b)
}

export function menuSpeechSpeeds(menu: ReservedMenu): number[] {
  return menu.speeds
    .flatMap((speed) => ('speedRtf' in speed ? [speed.speedRtf] : []))
    .sort((a, b) => a - b)
}

export function menuContexts(menu: ReservedMenu, speedTps: number): number[] {
  const speed = menu.speeds.find((s) => 'speedTps' in s && s.speedTps === speedTps)
  if (!speed || !('speedTps' in speed)) return []
  return speed.contexts.map((context) => context.contextLength).sort((a, b) => a - b)
}

export function menuConcurrency(menu: ReservedMenu, speedTps: number, contextLength: number): number[] {
  const speed = menu.speeds.find((s) => 'speedTps' in s && s.speedTps === speedTps)
  if (!speed || !('speedTps' in speed)) return []
  const context = speed.contexts.find((c) => c.contextLength === contextLength)
  if (!context) return []
  return [...context.peakConcurrency].sort((a, b) => a - b)
}

export function menuSpeechConcurrency(menu: ReservedMenu, speedRtf: number): number[] {
  const speed = menu.speeds.find((s) => 'speedRtf' in s && s.speedRtf === speedRtf)
  if (!speed || !('speedRtf' in speed)) return []
  return [...speed.peakConcurrency].sort((a, b) => a - b)
}

function lowestLlmUsage(menu: ReservedMenu): ReservedLlmUsage | null {
  const speedTps = menuSpeeds(menu)[0]
  if (speedTps === undefined) return null
  const contextLength = menuContexts(menu, speedTps)[0]
  if (contextLength === undefined) return null
  const peakConcurrency = menuConcurrency(menu, speedTps, contextLength)[0]
  if (peakConcurrency === undefined) return null
  return { speedTps, contextLength, peakConcurrency }
}

function lowestSpeechUsage(menu: ReservedMenu): ReservedSpeechUsage | null {
  const speedRtf = menuSpeechSpeeds(menu)[0]
  if (speedRtf === undefined) return null
  const peakConcurrency = menuSpeechConcurrency(menu, speedRtf)[0]
  if (peakConcurrency === undefined) return null
  return { speedRtf, peakConcurrency }
}

export function lowestUsageFrom(menu: ReservedMenu): ReservedUsage | null {
  switch (reservedMenuArm(menu)) {
    case 'llm':
      return lowestLlmUsage(menu)
    case 'speech':
      return lowestSpeechUsage(menu)
    default:
      return null
  }
}

function snapLlmUsage(menu: ReservedMenu, usage: ReservedUsage): ReservedLlmUsage | null {
  const wanted = isSpeechUsage(usage) ? (lowestLlmUsage(menu) ?? RESERVED_LLM_USAGE_DEFAULT) : usage
  const speedTps = nearestRung(menuSpeeds(menu), wanted.speedTps)
  if (speedTps === null) return null
  const contextLength = nearestRung(menuContexts(menu, speedTps), wanted.contextLength)
  if (contextLength === null) return null
  const peakConcurrency = nearestRung(menuConcurrency(menu, speedTps, contextLength), wanted.peakConcurrency)
  if (peakConcurrency === null) return null
  return { speedTps, contextLength, peakConcurrency }
}

function snapSpeechUsage(menu: ReservedMenu, usage: ReservedUsage): ReservedSpeechUsage | null {
  const wanted = isSpeechUsage(usage) ? usage : (lowestSpeechUsage(menu) ?? RESERVED_SPEECH_USAGE_DEFAULT)
  const speedRtf = nearestRung(menuSpeechSpeeds(menu), wanted.speedRtf)
  if (speedRtf === null) return null
  const peakConcurrency = nearestRung(menuSpeechConcurrency(menu, speedRtf), wanted.peakConcurrency)
  if (peakConcurrency === null) return null
  return { speedRtf, peakConcurrency }
}

export function snapUsageFrom(menu: ReservedMenu, usage: ReservedUsage): ReservedUsage | null {
  switch (reservedMenuArm(menu)) {
    case 'llm':
      return snapLlmUsage(menu, usage)
    case 'speech':
      return snapSpeechUsage(menu, usage)
    default:
      return null
  }
}
