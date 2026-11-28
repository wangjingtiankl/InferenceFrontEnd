
import type { Geometry } from './geometry'
import type { Timeline } from './timeline'


const attrCache = new WeakMap<Element, Record<string, string>>()
const styleCache = new WeakMap<Element, Record<string, string>>()
const varCache = new WeakMap<Element, Record<string, string>>()

export function at(node: SVGElement | null, key: string, value: string): void {
  if (!node) return
  let c = attrCache.get(node)
  if (!c) {
    c = {}
    attrCache.set(node, c)
  }
  if (c[key] === value) return
  c[key] = value
  node.setAttribute(key, value)
}

export function sty(node: SVGElement | null, key: string, value: string): void {
  if (!node) return
  let c = styleCache.get(node)
  if (!c) {
    c = {}
    styleCache.set(node, c)
  }
  if (c[key] === value) return
  c[key] = value
  node.style.setProperty(key, value)
}

export function cssVar(node: SVGElement | null, name: string, value: string): void {
  if (!node) return
  let c = varCache.get(node)
  if (!c) {
    c = {}
    varCache.set(node, c)
  }
  if (c[name] === value) return
  c[name] = value
  node.style.setProperty(name, value)
}

export const mixVar = (a: string, b: string, p: number): string =>
  `color-mix(in srgb, ${b} ${(p * 100).toFixed(1)}%, ${a})`

export function txt(node: SVGElement | null, value: string): void {
  if (node && node.textContent !== value) node.textContent = value
}


export type Pin = { el: SVGElement; arc: number; mint: boolean }

export type WipeKey =
  | 'rdStage'
  | 'rdDetail'
  | 'rdMetric'
  | 'rdMetricLab'
  | 'evalSc1'
  | 'evalSc2'
  | 'deployOk'
  | 'live1'
  | 'live2'
  | 'live3'
  | 'arr1'
  | 'arr2'
  | 'arr3'

export type Wipe = {
  key: WipeKey
  x: number
  y: number
  w: number
  h: number
  anchor: 'l' | 'r'
  fit: SVGGraphicsElement | null
}

export type ClosedLoopEls = {
  packet: SVGGElement
  pkShell: SVGGElement
  pkPays: SVGGElement[]
  tiles: SVGGElement[]
  gate: SVGGElement
  gateRotor: SVGGElement
  gateCard: SVGRectElement
  gateFlip: SVGGElement
  gateFront: SVGGElement
  gateBack: SVGGElement
  bladeT: SVGRectElement
  bladeB: SVGRectElement
  ringT: SVGCircleElement
  ringE: SVGCircleElement
  ringD: SVGCircleElement
  ringG: SVGCircleElement
  arrivalRing: SVGCircleElement
  trailA: SVGPathElement
  trailC: SVGPathElement
  trailE: SVGPathElement
  fA: SVGPathElement
  fC: SVGPathElement
  fE: SVGPathElement
  nTrain: SVGGElement
  nEval: SVGGElement
  nDeploy: SVGGElement
  trainCard: SVGRectElement
  trainGlow: SVGRectElement
  trainTicks: SVGGElement
  trainArrival: SVGGElement
  evalCard: SVGRectElement
  evalGlow: SVGRectElement
  evalOld: SVGRectElement[]
  evalSq: SVGRectElement[]
  evalSc1: SVGTextElement
  evalSc2: SVGTextElement
  deployCard: SVGRectElement
  deployGlow: SVGRectElement
  deployCore: SVGRectElement
  deployBar1: SVGRectElement
  deployBar2: SVGRectElement
  deployOk: SVGTextElement
  deployLive: SVGGElement
  live1: SVGTextElement
  live2: SVGTextElement
  live3: SVGTextElement
  trainArr1: SVGTextElement
  trainArr2: SVGTextElement
  trainArr3: SVGTextElement
  rdStage: SVGTextElement
  rdDetail: SVGTextElement
  rdMetric: SVGTextElement
  rdMetricLab: SVGTextElement
  slotGroups: SVGGElement[]
  wipes: Record<WipeKey, SVGRectElement>
}

export type ClosedLoopReadoutText = { stage: string; detail: string; label: string }

export type ClosedLoopStrings = {
  gateFront: string
  gateBack: string
  metricVersion: string
  metricThree: string
  metricDelta: string
  metricNone: string
  stages: {
    deploying: ClosedLoopReadoutText
    reflow: ClosedLoopReadoutText
    closed: ClosedLoopReadoutText
    training: ClosedLoopReadoutText
    handoffEval: ClosedLoopReadoutText
    evaluating: ClosedLoopReadoutText
    handoffDeploy: ClosedLoopReadoutText
  }
}

export type ClosedLoopScene = {
  geo: Geometry
  tl: Timeline
  root: SVGSVGElement
  flight: number
  gatePos: { x: number; y: number }
  els: ClosedLoopEls
  wipes: Record<WipeKey, Wipe>
  pins: Pin[]
  tickRects: SVGElement[]
  claimRects: SVGElement[]
  strings: ClosedLoopStrings
}
