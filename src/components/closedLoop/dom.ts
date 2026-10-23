// 画布上的小工具与「一帧要用的全部东西」的类型。
//
// 颜色不在脚本里算成 rgb，而是写成引用 CSS 变量的表达式
// （color-mix + var(...)）：落地页的主题是 class 驱动的（.light / .dark），
// 不是媒体查询驱动的，脚本缓存颜色会在换肤时失配 —— 让 CSS 自己解析才对。
//
// 本文件对应 demo `v3-closedloop/index.html` 脚本里的工具段（at / sty / cssVar / mix）。

import type { Geometry } from './geometry'
import type { Timeline } from './timeline'

/* ── DOM 小工具：值没变就不碰 DOM ───────────────────────── */

const attrCache = new WeakMap<Element, Record<string, string>>()
const styleCache = new WeakMap<Element, Record<string, string>>()
const varCache = new WeakMap<Element, Record<string, string>>()

/** 写表现属性（x / transform / stroke-dashoffset …）。 */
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

/** 写内联样式（opacity 之类）。内联样式压得住 CSS 规则，表现属性压不住。 */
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

/** CSS 规则会盖掉 SVG 表现属性 —— 需要被脚本改的样式一律走自定义属性。
 *  这里统一写 inline style 里的 --xxx，CSS 侧用 var(--xxx, 默认值) 引用。 */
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

/** 两个 token 按比例混色 —— 写进自定义属性的是表达式而不是算好的颜色，
 *  换肤时颜色自己跟着变。
 *  方向跟 demo 的 mix(c1,c2,p) 一致：p=0 → c1，p=1 → c2。 */
export const mixVar = (a: string, b: string, p: number): string =>
  `color-mix(in srgb, ${b} ${(p * 100).toFixed(1)}%, ${a})`

/** 改文字内容（计数跳动的分数、读数状态词）。 */
export function txt(node: SVGElement | null, value: string): void {
  if (node && node.textContent !== value) node.textContent = value
}

/* ── 场景：一帧要用的全部东西 ───────────────────────────── */

export type Pin = { el: SVGElement; arc: number; mint: boolean }

/** 擦出项：裁切窗 + 锚点（左对齐 = 擦出，右对齐 = 整串浮现）。 */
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

/** 一个擦出项：裁切窗的位置 + 被擦出的内容节点。 */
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

/** 读数栏的三个词（阶段 / 说明 / 收成什么）。 */
export type ClosedLoopReadoutText = { stage: string; detail: string; label: string }

/** 脚本要写进画面的文案 —— 全部由 i18n 注入，SVG 里不写死中文。 */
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
  /** 流向光的虚线周期 = 一圈弧长 / 4 */
  flight: number
  /** 闸门在回流段上的坐标（冲击波环要用） */
  gatePos: { x: number; y: number }
  els: ClosedLoopEls
  /** 13 个擦出项（位置与锚点来自原版，节点在建场时一次绑好） */
  wipes: Record<WipeKey, Wipe>
  pins: Pin[]
  tickRects: SVGElement[]
  claimRects: SVGElement[]
  strings: ClosedLoopStrings
}
