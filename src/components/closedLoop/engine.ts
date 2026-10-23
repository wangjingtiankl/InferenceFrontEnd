// 闭环动画的引擎 —— 建场景、跑循环、收摊。
//
// 对应 demo `v3-closedloop/index.html` 的脚本主体：
//   建场（探针 / 轮次格 / 认领格 / 闸门位姿 / 擦出表）→ 主循环 → 收摊。
//
// 时间轴只有一条：秒 → 弧长（速度剖面查表反解）→ 画面。
// 定格与实时走的是同一条曲线，所以「定格」和「正在播」永远对得上。
//
// 主题不在这里处理：颜色全部写成引用 CSS 变量的表达式，
// 换肤时由 CSS 自己重新解析（落地页的主题是 class 驱动的）。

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

export type ClosedLoopHandle = {
  /** 停在某一秒（减弱动效的静态帧用） */
  setSeconds: (sec: number) => void
  destroy: () => void
}

const SVG_NS = 'http://www.w3.org/2000/svg'

/** CSS 动画（轨道光晕 / 闸门环自转）跟脚本共用同一个时间轴。
 *  它们的 duration 恰好等于一圈（14s），所以 14 秒归零时相位连续、不跳变。 */
const CSS_ANIM_NAMES = ['clHaloPulse', 'clGateSpin']

function cssAnimations(): CSSAnimation[] {
  return document.getAnimations().filter((a): a is CSSAnimation => {
    const name = (a as CSSAnimation).animationName
    return typeof name === 'string' && CSS_ANIM_NAMES.includes(name)
  })
}

/** 画这条回路要量路径长度（getTotalLength）。jsdom 之类的环境没有这个 API，
 *  量不了就画不动 —— 那种环境下返回空句柄，SVG 保持 JSX 里的静态样子，不报错。 */
function geometrySupported(): boolean {
  return (
    typeof SVGPathElement !== 'undefined' &&
    typeof SVGPathElement.prototype.getTotalLength === 'function'
  )
}

export function mountClosedLoop(
  root: SVGSVGElement,
  opts: { reducedMotion?: boolean; strings: ClosedLoopStrings } = { strings: emptyStrings() },
): ClosedLoopHandle {
  if (!geometrySupported()) {
    return { setSeconds: () => {}, destroy: () => {} }
  }
  const geo = buildGeometry(root)
  const tl = buildTimeline(geo)

  const qa = <T extends Element>(sel: string): T[] => Array.from(root.querySelectorAll<T>(sel))
  /** JSX 里写死的元素 —— 缺了就是接线漏了，直接炸，不要静默画半张图。 */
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

  /* 探针：轨道两侧的焊盘点 —— 包走过时点亮 */
  const pins: Pin[] = []
  /* 引擎自己造出来的节点 —— 收摊时必须收走。
     React 的 StrictMode 会把 effect 跑两遍（挂 → 卸载 → 挂），
     第二次挂载会往同一组里再塞一份：12 格变 24 格、3 格变 6 格，
     旧的那一份还停在首帧不动（永远不亮的那几格）。 */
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

  /* 训练轮次格：12 格 + 3 格「被认领」 */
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

  /* 闸门的位置与朝向：立在回流段的固定一处 */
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

  /* 擦出表：位置与锚点来自原版，内容节点在建场时一次绑好 */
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

  const renderGn = (gn: number): void => {
    const g = gn * geo.total
    // depT = 「距部署开始多久」。圈首接缝落在部署段末尾，
    // 所有剧情事件都挂在 depT 上 —— 接缝就不再是特例。
    const depT = wrap(gn - tl.depStart, 1)
    renderRails(scene, gn, g)
    const p = renderPackage(scene, depT, g)
    const done = renderChips(scene, depT, p)
    renderGate(scene, depT)
    renderTrail(scene, gn, depT, g)
    const eRel =
      depT < tl.trainStartT ? 1 : Math.min(1, Math.max(0, (depT - tl.evalStartT) / (tl.evalEndT - tl.evalStartT)))
    renderReadout(scene, depT, done, Math.min(1, Math.max(0, (eRel - 0.34) / 0.1)), Math.min(1, Math.max(0, (eRel - 0.48) / 0.1)))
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
        /* 动画已被移除 —— 忽略 */
      }
    }
  }

  layoutNumbers(scene)

  const onResize = (): void => layoutNumbers(scene)

  /* 收摊：把引擎自己造的节点摘掉（探针、轮次格、几何用的隐藏路径），
     否则 StrictMode 的第二遍挂载会把它们再塞一份。 */
  const cleanupDom = (): void => {
    for (const el of created) el.remove()
    for (const el of Array.from(root.querySelectorAll('[id^="closedLoopGeom"]'))) el.remove()
  }

  if (opts.reducedMotion) {
    /* 静态降级：给「三个数到家」的定格 —— 这是整支动画的落点。
       停在最后一个数落地之后一点：闸门已翻到背面、三个数已进卡、
       「上一轮线上」那一行已经亮起来。 */
    renderGn(wrap(tl.land[2] + 0.012, 1))
    root.dataset.loopSec = 'static'
    return { setSeconds: () => {}, destroy: cleanupDom }
  }

  let raf = 0
  let t0: number | null = null
  let visible = true

  const loop = (ts: number): void => {
    if (t0 === null) t0 = ts
    const sec = ((ts - t0) / 1000) % CYCLE_SEC
    if (cssAnims.length === 0) cssAnims = cssAnimations()
    syncCssAnims(sec)
    renderSec(sec)
    raf = requestAnimationFrame(loop)
  }

  const start = (): void => {
    if (raf) return
    raf = requestAnimationFrame(loop)
  }
  const stop = (): void => {
    if (!raf) return
    cancelAnimationFrame(raf)
    raf = 0
  }

  /* 滚出视口停摆 —— 控制台页面很长，图不在眼前时不该继续烧 CPU */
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
      stop()
      syncCssAnims(sec)
      renderSec(sec)
    },
    destroy: () => {
      stop()
      observer?.disconnect()
      window.removeEventListener('resize', onResize)
      cleanupDom()
    },
  }
}

/** 13 个擦出项：裁切窗的位置与锚点来自原版。 */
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

/** 没有文案时的兜底（引擎在 i18n 未就绪时也要能画）。 */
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
