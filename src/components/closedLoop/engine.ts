
import { buildGeometry, CYCLE_SEC, wrap } from './geometry'
import { buildTimeline, GATE_U } from './timeline'
import {
  layoutNumbers,
  renderChips,
  renderGate,
  renderPackage,
  renderRails,
  renderReadout,
  renderTrail,
} from './render'
import {
  type ClosedLoopEls,
  type ClosedLoopScene,
  type ClosedLoopStrings,
  type Pin,
  type Wipe,
  type WipeKey,
} from './dom'

export type { ClosedLoopStrings } from './dom'

export type ClosedLoopStageKey = 'train' | 'eval' | 'deploy'

export type ClosedLoopHandle = {
  setSeconds: (sec: number) => void
  focusStage: (stage: ClosedLoopStageKey) => void
  resume: () => void
  destroy: () => void
}

const SVG_NS = 'http://www.w3.org/2000/svg'

const CSS_ANIM_NAMES = ['clHaloPulse', 'clGateSpin']

function cssAnimations(): CSSAnimation[] {
  return document.getAnimations().filter((a): a is CSSAnimation => {
    const name = (a as CSSAnimation).animationName
    return typeof name === 'string' && CSS_ANIM_NAMES.includes(name)
  })
}

function geometrySupported(): boolean {
  return (
    typeof SVGPathElement !== 'undefined' &&
    typeof SVGPathElement.prototype.getTotalLength === 'function'
  )
}

export function mountClosedLoop(
  root: SVGSVGElement,
  opts: {
    reducedMotion?: boolean
    strings: ClosedLoopStrings
    onStageChange?: (stage: ClosedLoopStageKey) => void
  } = { strings: emptyStrings() },
): ClosedLoopHandle {
  if (!geometrySupported()) {
    return { setSeconds: () => {}, focusStage: () => {}, resume: () => {}, destroy: () => {} }
  }
  const geo = buildGeometry(root)
  const tl = buildTimeline(geo)

  const qa = <T extends Element>(sel: string): T[] => Array.from(root.querySelectorAll<T>(sel))
  const need = <T extends Element>(sel: string): T => {
    const el = root.querySelector<T>(sel)
    if (!el) throw new Error(`closed loop: missing ${sel}`)
    return el
  }

  const els: ClosedLoopEls = {
    packet: need<SVGGElement>('#closedLoopPacket'),
    pkShell: need<SVGGElement>('#closedLoopPkShell'),
    pkPays: qa<SVGGElement>('.cl-pk-pay'),
    tiles: [
      need<SVGGElement>('#closedLoopTile0'),
      need<SVGGElement>('#closedLoopTile1'),
      need<SVGGElement>('#closedLoopTile2'),
    ],
    gate: need<SVGGElement>('#closedLoopGate'),
    gateRotor: need<SVGGElement>('#closedLoopGateRotor'),
    gateCard: need<SVGRectElement>('#closedLoopGateCard'),
    gateFlip: need<SVGGElement>('#closedLoopGateFlip'),
    gateFront: need<SVGGElement>('#closedLoopGateFront'),
    gateBack: need<SVGGElement>('#closedLoopGateBack'),
    bladeT: need<SVGRectElement>('#closedLoopBladeT'),
    bladeB: need<SVGRectElement>('#closedLoopBladeB'),
    ringT: need<SVGCircleElement>('#closedLoopRingT'),
    ringE: need<SVGCircleElement>('#closedLoopRingE'),
    ringD: need<SVGCircleElement>('#closedLoopRingD'),
    ringG: need<SVGCircleElement>('#closedLoopRingG'),
    arrivalRing: need<SVGCircleElement>('#closedLoopArrivalRing'),
    trailA: need<SVGPathElement>('#closedLoopTrailA'),
    trailC: need<SVGPathElement>('#closedLoopTrailC'),
    trailE: need<SVGPathElement>('#closedLoopTrailE'),
    fA: need<SVGPathElement>('#closedLoopFlowA'),
    fC: need<SVGPathElement>('#closedLoopFlowC'),
    fE: need<SVGPathElement>('#closedLoopFlowE'),
    nTrain: need<SVGGElement>('#closedLoopTrain'),
    nEval: need<SVGGElement>('#closedLoopEval'),
    nDeploy: need<SVGGElement>('#closedLoopDeploy'),
    trainCard: need<SVGRectElement>('#closedLoopTrainCard'),
    trainGlow: need<SVGRectElement>('#closedLoopTrainGlow'),
    trainTicks: need<SVGGElement>('#closedLoopTrainTicks'),
    trainArrival: need<SVGGElement>('#closedLoopTrainArrival'),
    evalCard: need<SVGRectElement>('#closedLoopEvalCard'),
    evalGlow: need<SVGRectElement>('#closedLoopEvalGlow'),
    evalOld: [
      need<SVGRectElement>('#closedLoopEvalOld1'),
      need<SVGRectElement>('#closedLoopEvalOld2'),
      need<SVGRectElement>('#closedLoopEvalOld3'),
    ],
    evalSq: [
      need<SVGRectElement>('#closedLoopEvalSq1'),
      need<SVGRectElement>('#closedLoopEvalSq2'),
      need<SVGRectElement>('#closedLoopEvalSq3'),
    ],
    evalSc1: need<SVGTextElement>('#closedLoopEvalSc1'),
    evalSc2: need<SVGTextElement>('#closedLoopEvalSc2'),
    deployCard: need<SVGRectElement>('#closedLoopDeployCard'),
    deployGlow: need<SVGRectElement>('#closedLoopDeployGlow'),
    deployCore: need<SVGRectElement>('#closedLoopDeployCore'),
    deployBar1: need<SVGRectElement>('#closedLoopDeployBar1'),
    deployBar2: need<SVGRectElement>('#closedLoopDeployBar2'),
    deployOk: need<SVGTextElement>('#closedLoopDeployOk'),
    deployLive: need<SVGGElement>('#closedLoopDeployLive'),
    live1: need<SVGTextElement>('#closedLoopLive1'),
    live2: need<SVGTextElement>('#closedLoopLive2'),
    live3: need<SVGTextElement>('#closedLoopLive3'),
    trainArr1: need<SVGTextElement>('#closedLoopTrainArr1'),
    trainArr2: need<SVGTextElement>('#closedLoopTrainArr2'),
    trainArr3: need<SVGTextElement>('#closedLoopTrainArr3'),
    rdStage: need<SVGTextElement>('#closedLoopRdStage'),
    rdDetail: need<SVGTextElement>('#closedLoopRdDetail'),
    rdMetric: need<SVGTextElement>('#closedLoopRdMetric'),
    rdMetricLab: need<SVGTextElement>('#closedLoopRdMetricLab'),
    slotGroups: qa<SVGGElement>('.cl-slot'),
    wipes: {
      rdStage: need<SVGRectElement>('#closedLoopWipeStage'),
      rdDetail: need<SVGRectElement>('#closedLoopWipeDetail'),
      rdMetric: need<SVGRectElement>('#closedLoopWipeMetric'),
      rdMetricLab: need<SVGRectElement>('#closedLoopWipeMetricLab'),
      evalSc1: need<SVGRectElement>('#closedLoopWipeEval1'),
      evalSc2: need<SVGRectElement>('#closedLoopWipeEval2'),
      deployOk: need<SVGRectElement>('#closedLoopWipeDeploy'),
      live1: need<SVGRectElement>('#closedLoopWipeLive1'),
      live2: need<SVGRectElement>('#closedLoopWipeLive2'),
      live3: need<SVGRectElement>('#closedLoopWipeLive3'),
      arr1: need<SVGRectElement>('#closedLoopWipeArr1'),
      arr2: need<SVGRectElement>('#closedLoopWipeArr2'),
      arr3: need<SVGRectElement>('#closedLoopWipeArr3'),
    },
  }

  const pins: Pin[] = []
  const created: Element[] = []
  {
    const group = root.querySelector<SVGGElement>('#closedLoopPins')
    if (group) {
      const spec: [('A' | 'C' | 'E'), number[]][] = [
        ['A', [0.16, 0.32, 0.48, 0.64, 0.8, 0.93]],
        ['C', [0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.93]],
        ['E', [0.08, 0.18, 0.28, 0.38, 0.62, 0.72, 0.82, 0.9]],
      ]
      for (const [k, us] of spec) {
        for (const u of us) {
          const p = geo.segPt(k, u)
          const tg = geo.segTan(k, u)
          const nl = Math.hypot(tg.x, tg.y) || 1
          const nx = -tg.y / nl
          const ny = tg.x / nl
          const L = 7.5
          const line = document.createElementNS(SVG_NS, 'line')
          line.setAttribute('x1', (p.x - nx * L).toFixed(2))
          line.setAttribute('y1', (p.y - ny * L).toFixed(2))
          line.setAttribute('x2', (p.x + nx * L).toFixed(2))
          line.setAttribute('y2', (p.y + ny * L).toFixed(2))
          line.setAttribute('class', 'cl-pin')
          group.appendChild(line)
          created.push(line)
          pins.push({ el: line, arc: geo.cum[k] + u * geo.len[k], mint: k === 'E' })
        }
      }
    }
  }

  const tickRects: SVGElement[] = []
  const claimRects: SVGElement[] = []
  {
    const X0 = 38
    const STEP = 7.9
    const W = 5
    const tickGroup = els.trainTicks
    const claimGroup = root.querySelector<SVGGElement>('#closedLoopTrainClaims')
    for (let i = 0; i < 12; i++) {
      const r = document.createElementNS(SVG_NS, 'rect')
      r.setAttribute('x', String(X0 + i * STEP))
      r.setAttribute('y', '110')
      r.setAttribute('width', String(W))
      r.setAttribute('height', '4.4')
      r.setAttribute('rx', '1.5')
      r.setAttribute('class', 'cl-node-sq')
      tickGroup.appendChild(r)
      created.push(r)
      tickRects.push(r)
    }
    for (let j = 0; j < 3; j++) {
      const r = document.createElementNS(SVG_NS, 'rect')
      r.setAttribute('x', String(X0 + (9 + j) * STEP))
      r.setAttribute('y', '110')
      r.setAttribute('width', String(W))
      r.setAttribute('height', '4.4')
      r.setAttribute('rx', '1.5')
      r.setAttribute('class', 'cl-node-sq')
      r.setAttribute('opacity', '0')
      claimGroup?.appendChild(r)
      created.push(r)
      claimRects.push(r)
    }
  }

  const gatePos = { x: 0, y: 0 }
  {
    const gp = geo.segPt('E', GATE_U)
    const gt = geo.segTan('E', GATE_U)
    let gAng = (Math.atan2(gt.y, gt.x) * 180) / Math.PI
    if (gAng > 90) gAng -= 180
    else if (gAng < -90) gAng += 180
    gatePos.x = gp.x
    gatePos.y = gp.y
    els.gate.setAttribute('transform', `translate(${gp.x.toFixed(1)},${gp.y.toFixed(1)})`)
    els.gateRotor.setAttribute('transform', `rotate(${gAng.toFixed(2)})`)
  }

  const wipes = buildWipes(els)

  const scene: ClosedLoopScene = {
    geo,
    tl,
    root,
    flight: geo.total / 4,
    gatePos,
    els,
    wipes,
    pins,
    tickRects,
    claimRects,
    strings: opts.strings,
  }

  let activeStage: ClosedLoopStageKey | null = null

  const renderGn = (gn: number): void => {
    const g = gn * geo.total
    const depT = wrap(gn - tl.depStart, 1)
    renderRails(scene, g)
    const p = renderPackage(scene, depT, g)
    const done = renderChips(scene, depT, p)
    renderGate(scene, depT)
    renderTrail(scene, gn, depT, g)
    const eRel =
      depT < tl.trainStartT ? 1 : Math.min(1, Math.max(0, (depT - tl.evalStartT) / (tl.evalEndT - tl.evalStartT)))
    renderReadout(scene, depT, done, Math.min(1, Math.max(0, (eRel - 0.34) / 0.1)), Math.min(1, Math.max(0, (eRel - 0.48) / 0.1)))
    const nextStage: ClosedLoopStageKey =
      depT < tl.trainStartT ? 'deploy' : depT < tl.evalStartT ? 'train' : 'eval'
    if (nextStage !== activeStage) {
      activeStage = nextStage
      opts.onStageChange?.(nextStage)
    }
  }

  const renderSec = (sec: number): void => {
    renderGn(geo.gAtTime(sec) / geo.total)
    root.dataset.loopSec = sec.toFixed(2)
  }

  let cssAnims = cssAnimations()
  const syncCssAnims = (sec: number): void => {
    for (const a of cssAnims) {
      const timing = a.effect?.getTiming()
      const dur = Number(timing?.duration ?? 0)
      if (!dur) continue
      try {
        a.currentTime = (sec * 1000) % dur
      } catch {
      }
    }
  }

  layoutNumbers(scene)

  const onResize = (): void => layoutNumbers(scene)

  const cleanupDom = (): void => {
    for (const el of created) el.remove()
    for (const el of Array.from(root.querySelectorAll('[id^="closedLoopGeom"]'))) el.remove()
  }

  const stageSec = (stage: ClosedLoopStageKey): number => {
    if (stage === 'train') return geo.timeOfGn(wrap(tl.trainStart + wrap(tl.trainEnd - tl.trainStart, 1) * 0.72, 1))
    if (stage === 'eval') return geo.timeOfGn(wrap(tl.evalStart + wrap(tl.evalEnd - tl.evalStart, 1) * 0.76, 1))
    return geo.timeOfGn(wrap(tl.depStart + wrap(tl.depEnd - tl.depStart, 1) * 0.85, 1))
  }

  if (opts.reducedMotion) {
    renderGn(wrap(tl.land[2] + 0.012, 1))
    root.dataset.loopSec = 'static'
    return {
      setSeconds: (sec: number) => {
        renderSec(sec)
      },
      focusStage: (stage: ClosedLoopStageKey) => {
        renderSec(stageSec(stage))
      },
      resume: () => {},
      destroy: cleanupDom,
    }
  }

  let raf = 0
  let t0: number | null = null
  let currentSec = 0
  let manualPaused = false
  let visible = true

  const loop = (ts: number): void => {
    if (t0 === null) t0 = ts - currentSec * 1000
    const sec = ((ts - t0) / 1000) % CYCLE_SEC
    currentSec = sec
    if (cssAnims.length === 0) cssAnims = cssAnimations()
    syncCssAnims(sec)
    renderSec(sec)
    raf = requestAnimationFrame(loop)
  }

  const start = (): void => {
    if (raf || manualPaused) return
    t0 = null
    raf = requestAnimationFrame(loop)
  }
  const stop = (): void => {
    if (!raf) return
    cancelAnimationFrame(raf)
    raf = 0
  }

  let observer: IntersectionObserver | null = null
  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver((entries) => {
      const next = entries.some((e) => e.isIntersecting)
      if (next === visible) return
      visible = next
      if (visible) start()
      else stop()
    })
    observer.observe(root)
  }

  window.addEventListener('resize', onResize)
  start()

  return {
    setSeconds: (sec: number) => {
      manualPaused = true
      stop()
      currentSec = wrap(sec, CYCLE_SEC)
      syncCssAnims(currentSec)
      renderSec(currentSec)
    },
    focusStage: (stage: ClosedLoopStageKey) => {
      manualPaused = true
      stop()
      currentSec = stageSec(stage)
      syncCssAnims(currentSec)
      renderSec(currentSec)
    },
    resume: () => {
      manualPaused = false
      if (visible) start()
    },
    destroy: () => {
      stop()
      observer?.disconnect()
      window.removeEventListener('resize', onResize)
      cleanupDom()
    },
  }
}

function buildWipes(els: ClosedLoopEls): Record<WipeKey, Wipe> {
  const table: Record<WipeKey, Omit<Wipe, 'key' | 'fit'>> = {
    rdStage: { x: 22, y: 422, w: 230, h: 28, anchor: 'l' },
    rdDetail: { x: 22, y: 450, w: 230, h: 18, anchor: 'l' },
    rdMetric: { x: 498, y: 426, w: 150, h: 26, anchor: 'r' },
    rdMetricLab: { x: 498, y: 452, w: 150, h: 16, anchor: 'r' },
    evalSc1: { x: 38, y: 340, w: 40, h: 18, anchor: 'l' },
    evalSc2: { x: 80, y: 340, w: 44, h: 18, anchor: 'l' },
    deployOk: { x: 384, y: 202, w: 46, h: 18, anchor: 'l' },
    live1: { x: 384, y: 234, w: 38, h: 16, anchor: 'l' },
    live2: { x: 426, y: 234, w: 32, h: 16, anchor: 'l' },
    live3: { x: 460, y: 234, w: 12, h: 16, anchor: 'l' },
    arr1: { x: 38, y: 142, w: 34, h: 20, anchor: 'l' },
    arr2: { x: 74, y: 142, w: 30, h: 20, anchor: 'l' },
    arr3: { x: 106, y: 142, w: 14, h: 20, anchor: 'l' },
  }
  const fit: Record<WipeKey, SVGGraphicsElement | null> = {
    rdStage: els.rdStage,
    rdDetail: els.rdDetail,
    rdMetric: els.rdMetric,
    rdMetricLab: els.rdMetricLab,
    evalSc1: els.evalSc1,
    evalSc2: els.evalSc2,
    deployOk: els.deployOk,
    live1: els.live1,
    live2: els.live2,
    live3: els.live3,
    arr1: els.trainArr1,
    arr2: els.trainArr2,
    arr3: els.trainArr3,
  }
  const out = {} as Record<WipeKey, Wipe>
  for (const key of Object.keys(table) as WipeKey[]) {
    out[key] = { key, ...table[key], fit: fit[key] }
  }
  return out
}

function emptyStrings(): ClosedLoopStrings {
  const stage = { stage: '', detail: '', label: '' }
  return {
    gateFront: '',
    gateBack: '',
    metricVersion: 'v2',
    metricThree: '',
    metricDelta: '',
    metricNone: '—',
    stages: {
      deploying: stage,
      reflow: stage,
      closed: stage,
      training: stage,
      handoffEval: stage,
      evaluating: stage,
      handoffDeploy: stage,
    },
  }
}
