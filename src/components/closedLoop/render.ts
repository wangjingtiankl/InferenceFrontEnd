// 渲染：轨道与探针 / 版本包与三张票 / 三台机器 / 闸门 / 彗尾与冲击波环 / 底部读数。
//
// 与 demo `v3-closedloop/index.html` 的脚本逐段对应（原版移植，不重画）：
//   renderRails  ← 探针点亮 + 流向光跟着包的弧长走
//   renderPackage← 整包 → 压实成薄荷小票 → 裂成三张票 → 飞回训练口 → 落地
//   renderChips  ← 训练格逐格点亮 / 评测两版对照 / 部署节点 + 200 OK + 线上三个数
//   renderGate   ← 叶片开合 + 牌面翻两次（整包带回 ⇄ 只留 3 个数）
//   renderTrail  ← 彗尾 + 四枚冲击波环
//   renderReadout← 底部读数栏（阶段 / 说明 / 收成什么）
//
// 颜色一律写表达式（var(...) / color-mix），不落具体色值：换肤由 CSS 自己解析。

import { clamp, lerp, phaseT, ramp, smooth, wrap, winBox, type Sample } from './geometry'
import { at, cssVar, mixVar, sty, txt, type ClosedLoopScene, type Wipe, type WipeKey } from './dom'

/* ── 数字擦出 ─────────────────────────────────────────────
   每个擦出项 = { 裁切框, 锚点, 内容节点 }
     anchor 'l'：左对齐，裁切窗从文字左边缘往右长开（擦出）
     anchor 'r'：右对齐，整串字一次性淡入（不切字）
   右对齐不能切：窗从右往左长开时最右那个字先露头（半个 2 像问号）。
   淡入要写在文字自己身上 —— clipPath 子元素的 opacity 无效。 */

/** 文字实际边界缓存：按 id + 内容 + 字号缓存。
 *  字号要进 key —— 换语言或改断点之后宽度都会变。 */
let bbCache: Record<string, { x: number; w: number; r: number }> = {}

export function clearTextBoxCache(): void {
  bbCache = {}
}

function textBox(node: SVGGraphicsElement | null): { x: number; w: number; r: number } | null {
  if (!node) return null
  const fs = Number.parseFloat(getComputedStyle(node).fontSize) || 0
  const key = `${node.id}|${node.textContent}|${fs}`
  const hit = bbCache[key]
  if (hit) return hit
  let b: DOMRect
  try {
    b = node.getBBox()
  } catch {
    return null
  }
  if (!b || !b.width) return null
  const box = { x: b.x, w: b.width, r: b.x + b.width }
  bbCache[key] = box
  return box
}

function wipe(scene: ClosedLoopScene, w: Wipe, p: number): void {
  const el = scene.els.wipes[w.key]
  if (!el) return
  const e = smooth(clamp(p, 0, 1))
  const box = w.fit ? textBox(w.fit) : null
  if (w.anchor === 'r') {
    // 右对齐：整串字一起淡入。裁切窗按文字实际边界取（不按写死的 498）。
    let x0 = w.x
    let wpx = w.w
    if (box) {
      x0 = box.r
      wpx = Math.max(4, Math.min(w.w, x0 - box.x + 1))
    }
    at(el, 'x', (x0 - wpx).toFixed(2))
    at(el, 'width', wpx.toFixed(2))
    if (w.fit) sty(w.fit, 'opacity', e.toFixed(3))
  } else {
    // 左对齐：裁切窗从文字左边缘往右长开，窗宽 = 文字实际宽度。
    let x = w.x
    let wpx = w.w
    if (box) {
      x = box.x
      wpx = box.w + 1
    }
    at(el, 'x', x.toFixed(2))
    at(el, 'width', (wpx * e).toFixed(2))
    sty(el, 'opacity', '1')
    if (w.fit) sty(w.fit, 'opacity', '1')
  }
}

/** 数字往上跳：整数位先到，小数位最后落。 */
function countUp(p: number, target: number): string {
  if (p <= 0) return '—'
  if (p >= 1) return target.toFixed(1)
  if (p < 0.88) return String(Math.floor(target * p))
  return (target * p).toFixed(1)
}

/* ── 轨道 + 探针 ───────────────────────────────────────── */
export function renderRails(scene: ClosedLoopScene, gn: number, g: number): void {
  const { geo, els, pins } = scene
  // 流向光：光从包里长出来，往前跑 22 个单位（周期 = 一圈弧长 / 4）。
  const lightOffset = (k: 'A' | 'C' | 'E'): number => {
    const local = wrap(geo.cum[k] - g, scene.flight)
    return -local
  }
  at(els.fA, 'stroke-dashoffset', lightOffset('A').toFixed(1))
  at(els.fC, 'stroke-dashoffset', lightOffset('C').toFixed(1))
  at(els.fE, 'stroke-dashoffset', lightOffset('E').toFixed(1))
  // 探针：包走过的地方逐个点亮，留下拖尾
  for (const pin of pins) {
    const fwd = wrap(pin.arc - g, geo.total)
    const behind = geo.total - fwd
    let lit = 0
    if (behind < 52) lit = Math.max(lit, 1 - behind / 52)
    if (fwd < 16) lit = Math.max(lit, 0.4 * (1 - fwd / 16))
    if (lit <= 0.02) {
      cssVar(pin.el, '--pinStroke', 'var(--cl-pin)')
      at(pin.el, 'opacity', '0.55')
    } else {
      cssVar(pin.el, '--pinStroke', pin.mint ? 'var(--cl-mint)' : 'var(--cl-glow)')
      at(pin.el, 'opacity', (0.35 + 0.6 * lit).toFixed(2))
    }
  }
}

/* ── 版本包 + 三张票 ───────────────────────────────────── */
function setPay(scene: ClosedLoopScene, kind: string, v: number): void {
  for (const el of paysOf(scene, kind)) sty(el, 'opacity', v.toFixed(3))
}

function paysOf(scene: ClosedLoopScene, kind: string): SVGGElement[] {
  return scene.els.pkPays.filter((el) => el.getAttribute('data-kind') === kind)
}

/** 票的扇形间距：判据是票高，不是票宽。 */
function fanGap(scene: ClosedLoopScene): number {
  const r = scene.els.tiles[0]?.querySelector('rect')
  if (!r) return 19
  let h = 0
  try {
    h = r.getBBox().height
  } catch {
    h = 14
  }
  return Math.max(14, h + 5)
}

export function renderPackage(scene: ClosedLoopScene, depT: number, g: number): Sample {
  const { geo, tl, els } = scene
  const ev = tl
  const p = geo.sample(g)
  at(els.packet, 'transform', `translate(${p.x.toFixed(2)},${p.y.toFixed(2)})`)

  // 过闸：整包压成一枚薄荷小票，然后裂成三个数。
  // 压实是一个「窗口」：过闸时缩到 0.35（34×22 → 12×8.8），到训练口进包时涨回 1。
  const comp =
    ramp(depT, ev.gateT + 0.004, ev.gateT + 0.014, 0, 1) *
    (1 - ramp(depT, ev.trainStartT - 0.01, ev.trainStartT + 0.002, 0, 1))
  at(els.pkShell, 'transform', `scale(${lerp(1, 0.35, comp).toFixed(4)})`)
  setPay(scene, 'mint', comp)

  // 载荷形态：跟着阶段换内容。同一时刻只显示一套图形。
  const pData =
    ramp(depT, ev.trainStartT, ev.trainStartT + 0.06, 0, 1) *
    (1 - ramp(depT, ev.evalStartT - 0.032, ev.evalStartT - 0.012, 0, 1))
  const pTwo =
    ramp(depT, ev.evalStartT - 0.014, ev.evalStartT + 0.016, 0, 1) *
    (1 - ramp(depT, 1 - 0.032, 1 - 0.012, 0, 1))
  const pNode =
    ramp(depT, -0.014, 0.016, 0, 1) * (1 - ramp(depT, ev.gateT + 0.002, ev.gateT + 0.014, 0, 1))
  const pMintFade = 1 - comp
  setPay(scene, 'data', pData * pMintFade)
  setPay(scene, 'two', pTwo * pMintFade)
  setPay(scene, 'node', pNode * pMintFade)

  // 三张票：过闸时从包里裂出来，领先包沿回流线飞回训练口，落地时溶进训练卡。
  const tileIn = ramp(depT, ev.tick, ev.tick + 0.026, 0, 1)
  // 整组共用一个机头方向（中间那张票的切线），组内的错开量才是干净的「沿路 + 垂直扇」。
  const leadMid = lerp(0, ev.lead[1], smooth(clamp(tileIn / 0.72, 0, 1)))
  const qm = geo.sample(g + leadMid)
  const nl = Math.hypot(qm.tx, qm.ty) || 1
  const nx = -qm.ty / nl
  const ny = qm.tx / nl
  // 角度归一化到 -90..90，票面永远朝上。
  let qa = (Math.atan2(qm.ty, qm.tx) * 180) / Math.PI
  if (qa > 90) qa -= 180
  else if (qa < -90) qa += 180
  for (let i = 0; i < 3; i++) {
    const el = els.tiles[i]
    if (!el) continue
    const em = clamp((tileIn - i * 0.15) / 0.72, 0, 1)
    if (em <= 0 || p.k !== 'E') {
      sty(el, 'opacity', '0')
      continue
    }
    const lead = lerp(0, ev.lead[i] ?? 0, smooth(em))
    const q = geo.sample(g + lead)
    const fan = (i - 1) * fanGap(scene)
    at(el, 'transform', `translate(${(q.x + nx * fan).toFixed(2)},${(q.y + ny * fan).toFixed(2)}) rotate(${qa.toFixed(1)})`)
    const landed = ramp(depT, ev.landT[i] ?? 0, (ev.landT[i] ?? 0) + 0.012, 0, 1)
    sty(el, 'opacity', (tileIn * (1 - i * 0.1) * (1 - landed)).toFixed(3))
  }

  // 三个数落进训练卡 —— 全部相对「行时钟」rowSince 算（跨圈尾也连续）。
  const rowSince = wrap(depT - ev.rowOpenT, 1)
  const a = ev.landOff.map((off) => ramp(rowSince, off, off + 0.01, 0, 1))
  wipe(scene, wipeOf(scene, 'arr1'), a[0] ?? 0)
  wipe(scene, wipeOf(scene, 'arr2'), a[1] ?? 0)
  wipe(scene, wipeOf(scene, 'arr3'), a[2] ?? 0)
  const arrVis =
    Math.max(a[0] ?? 0, a[1] ?? 0, a[2] ?? 0) * (1 - ramp(rowSince, ev.arrFadeA, ev.arrFadeB, 0, 1))
  sty(els.trainArrival, 'opacity', arrVis.toFixed(3))
  // 落地环：跟着最后一张票走（票落在训练芯入口 F 段起点附近）
  const lp = geo.segPt('F', 0)
  const ringOp = 0.55 * Math.max(0, 1 - Math.abs(rowSince - (ev.landOff[2] ?? 0)) / 0.01)
  cssVar(els.arrivalRing, '--ringOp', ringOp.toFixed(3))
  at(els.arrivalRing, 'cx', lp.x.toFixed(1))
  at(els.arrivalRing, 'cy', lp.y.toFixed(1))
  return p
}

/* ── 三台机器 ─────────────────────────────────────────── */
export function renderChips(scene: ClosedLoopScene, depT: number, p: Sample): number {
  const { tl, els } = scene
  const ev = tl
  // 卡片高亮：训练卡从三个数落地开始亮；部署卡从包进部署机亮到三个数被票带走为止。
  const aT = winBox(depT, ev.rowOpenT - 0.006, ev.trainEndT + 0.02, 0.012)
  const aE =
    ramp(depT, ev.evalStartT, ev.evalStartT + 0.02, 0, 1) *
    (1 - ramp(depT, ev.evalEndT, ev.evalEndT + 0.02, 0, 1))
  const aD = winBox(depT, 0, ev.tick + 0.016, 0.012)
  at(els.nTrain, 'transform', `translate(0,${(-2.2 * aT).toFixed(2)})`)
  at(els.nEval, 'transform', `translate(0,${(-2.2 * aE).toFixed(2)})`)
  at(els.nDeploy, 'transform', `translate(0,${(-2.2 * aD).toFixed(2)})`)
  sty(els.trainGlow, 'opacity', (0.14 * aT).toFixed(3))
  sty(els.evalGlow, 'opacity', (0.14 * aE).toFixed(3))
  sty(els.deployGlow, 'opacity', (0.14 * aD).toFixed(3))
  // 卡片的描边和阴影：走自定义属性，否则 CSS 规则会盖掉表现属性
  const cards: [SVGRectElement, number][] = [
    [els.trainCard, aT],
    [els.evalCard, aE],
    [els.deployCard, aD],
  ]
  for (const [card, a] of cards) {
    cssVar(card, '--cStroke', mixVar('var(--cl-card)', 'var(--cl-card-hot)', a))
    cssVar(card, '--cFilter', a > 0.05 ? 'url(#closedLoopFCardHot)' : 'url(#closedLoopFCard)')
  }

  // 槽：包在芯里时槽口才亮；三个数到家（闸门 → 训练口）转薄荷
  const arrived = depT >= ev.gateT && depT < ev.trainStartT
  for (const sg of els.slotGroups) {
    const winEl = sg.querySelector('.cl-slot-win')
    const edgeEl = sg.querySelector('.cl-slot-edge')
    const isF = sg.getAttribute('data-slot') === 'F'
    const on = sg.getAttribute('data-slot') === p.k
    at(sg, 'opacity', on || (isF && arrived) ? '1' : '0')
    cssVar(winEl as SVGElement | null, '--slotFill', arrived && isF ? 'var(--cl-slot-arr)' : 'var(--cl-slot-fill)')
    cssVar(edgeEl as SVGElement | null, '--slotEdge', arrived && isF ? 'var(--cl-slot-edge-arr)' : 'var(--cl-slot-edge)')
  }

  // 训练机：12 格一格一格点亮 + 最后三格被三个数认领（认领用行时钟，跨圈尾连续）
  const uT = phaseT(depT, ev.trainStartT, ev.trainEndT)
  let lit = 0
  const rowSinceC = wrap(depT - ev.rowOpenT, 1)
  const claim = ev.landOff.map((off) => ramp(rowSinceC, off, off + 0.01, 0, 1))
  for (let ic = 0; ic < 12; ic++) {
    const tick = scene.tickRects[ic]
    if (!tick) continue
    const frac = clamp((uT - (0.06 + ic * 0.052)) / 0.1, 0, 1)
    if (frac <= 0) {
      cssVar(tick, '--sqFill', 'var(--cl-tick-off)')
      at(tick, 'opacity', '0.35')
      continue
    }
    lit = ic + 1
    cssVar(tick, '--sqFill', mixVar('var(--cl-core)', 'var(--cl-glow)', frac))
    at(tick, 'opacity', '1')
  }
  for (let icc = 0; icc < 3; icc++) {
    const c = scene.claimRects[icc]
    if (!c) continue
    cssVar(c, '--sqFill', mixVar('var(--cl-claim-start)', 'var(--cl-tick-claim)', claim[icc] ?? 0))
    at(c, 'opacity', (claim[icc] ?? 0).toFixed(3))
  }
  // 轮次条在三个数落地后才淡出，让「被认领的三格」看得见。
  const claimAll = Math.max(claim[0] ?? 0, claim[1] ?? 0, claim[2] ?? 0)
  let tickFade = 1 - clamp((rowSinceC - ev.arrFadeA) / (ev.arrFadeB - ev.arrFadeA), 0, 1)
  if (claimAll < 1) tickFade = Math.max(tickFade, 0.35)
  at(els.trainTicks, 'opacity', tickFade.toFixed(3))
  const done = clamp(lit, 0, 12)

  // 评测机：新版先跑完，旧版慢一截。
  // 评测进度在「训练开始」处复位：上一轮的分数先收进卡里，等下一轮评测再跳出来。
  const eRel =
    depT < ev.trainStartT ? 1 : clamp((depT - ev.evalStartT) / (ev.evalEndT - ev.evalStartT), 0, 1)
  for (let i = 0; i < 3; i++) {
    const sp = clamp((eRel - 0.1 - i * 0.1) / 0.1, 0, 1)
    cssVar(els.evalSq[i] ?? null, '--sqFill', mixVar('var(--cl-tick-off)', 'var(--cl-glow)', sp))
    const op = clamp((eRel - 0.22 - i * 0.08) / 0.1, 0, 1)
    cssVar(els.evalOld[i] ?? null, '--sqFill', mixVar('var(--cl-tick-off)', 'var(--cl-txt-2)', op))
  }
  const pSc1 = clamp((eRel - 0.34) / 0.1, 0, 1)
  const pSc2 = clamp((eRel - 0.48) / 0.1, 0, 1)
  txt(els.evalSc1, countUp(pSc1, 72.4))
  txt(els.evalSc2, countUp(pSc2, 86.1))
  wipe(scene, wipeOf(scene, 'evalSc1'), pSc1)
  wipe(scene, wipeOf(scene, 'evalSc2'), pSc2)

  // 部署机：节点亮起，接口回 200（逐位跳出）+ 线上只留的三个数
  const uD = ramp(depT, 0, ev.depEndT, 0, 1)
  cssVar(
    els.deployCore,
    '--coreFill',
    mixVar('var(--cl-pay-core)', 'var(--cl-glow)', clamp((uD - 0.12) / 0.16, 0, 1)),
  )
  const pOk = clamp((uD - 0.42) / 0.16, 0, 1)
  txt(els.deployOk, pOk <= 0 ? '' : pOk < 0.4 ? '2' : pOk < 0.72 ? '20' : pOk < 0.96 ? '200' : '200 OK')
  wipe(scene, wipeOf(scene, 'deployOk'), pOk)
  at(els.deployBar1, 'width', (52 * clamp((uD - 0.16) / 0.3, 0, 1)).toFixed(2))
  at(els.deployBar2, 'width', (34 * clamp((uD - 0.28) / 0.3, 0, 1)).toFixed(2))
  // 线上三个数：部署完成后逐个亮起 —— 「只留三个数」第一次被看见
  const l1 = ramp(depT, ev.liveAT, ev.liveAT + 0.014, 0, 1)
  const l2 = ramp(depT, ev.liveBT, ev.liveBT + 0.014, 0, 1)
  const l3 = ramp(depT, ev.liveCT, ev.liveCT + 0.014, 0, 1)
  wipe(scene, wipeOf(scene, 'live1'), l1)
  wipe(scene, wipeOf(scene, 'live2'), l2)
  wipe(scene, wipeOf(scene, 'live3'), l3)
  // 三个数被票带走的时候，卡上这一组一起退场 —— 数字是搬家不是复制。
  sty(els.deployLive, 'opacity', aD.toFixed(3))
  return done
}

/* ── 闸门：叶片开合 + 牌子翻面 ─────────────────────────── */
export function renderGate(scene: ClosedLoopScene, depT: number): void {
  const { tl, els } = scene
  const ev = tl
  const open =
    ramp(depT, ev.gateOpenA, ev.gateOpenB, 0, 1) * (1 - ramp(depT, ev.gateShutA, ev.gateShutB, 0, 1))
  // 开得快、合得慢，中间有一点点回弹
  const e = open < 1 ? 1 - (1 - open) ** 3 : 1
  at(els.bladeT, 'transform', `translate(0,${(-25 * e).toFixed(2)}) rotate(${(-4 * e).toFixed(2)})`)
  at(els.bladeB, 'transform', `translate(0,${(25 * e).toFixed(2)}) rotate(${(4 * e).toFixed(2)})`)

  // 牌面翻两次：正「整包带回」→ 背「只留 3 个数」→ 再翻回正面。
  let sScale = 1
  let fFront = 1
  let fBack = 0
  if (depT >= ev.flipA && depT < ev.flipB) {
    const f1 = (depT - ev.flipA) / (ev.flipB - ev.flipA)
    sScale = Math.max(0.03, Math.abs(Math.cos(Math.PI * f1)))
    fFront = clamp(1 - f1 / 0.55, 0, 1)
    fBack = clamp((f1 - 0.55) / 0.25, 0, 1)
  } else if (depT >= ev.flipB && depT < ev.flip2A) {
    sScale = 1
    fFront = 0
    fBack = 1
  } else if (depT >= ev.flip2A && depT < ev.flip2B) {
    const f2 = (depT - ev.flip2A) / (ev.flip2B - ev.flip2A)
    sScale = Math.max(0.03, Math.abs(Math.cos(Math.PI * f2)))
    fBack = clamp(1 - f2 / 0.45, 0, 1)
    fFront = clamp((f2 - 0.45) / 0.3, 0, 1)
  } else if (depT >= ev.flip2B) {
    sScale = 1
    fFront = 1
    fBack = 0
  }
  at(els.gateFlip, 'transform', `scale(${sScale.toFixed(4)},1)`)
  sty(els.gateFront, 'opacity', fFront.toFixed(3))
  sty(els.gateBack, 'opacity', fBack.toFixed(3))
}

/* ── 彗尾 + 冲击波环 ──────────────────────────────────── */
export function renderTrail(scene: ClosedLoopScene, gn: number, depT: number, g: number): void {
  const { els } = scene
  trail(scene, els.trailA, gn, 'A', g)
  trail(scene, els.trailC, gn, 'C', g)
  trail(scene, els.trailE, gn, 'E', g)
  // 冲击波环：环心 = 包进入这一段的位置（= 该段起点）。
  ring(scene, els.ringT, depT, scene.tl.trainStartT, 'F')
  ring(scene, els.ringE, depT, scene.tl.evalStartT, 'B')
  ring(scene, els.ringD, depT, 0, 'D')
  ring(scene, els.ringG, depT, scene.tl.gateT, scene.gatePos.x, scene.gatePos.y)
}

function trail(scene: ClosedLoopScene, el: SVGPathElement, gn: number, k: 'A' | 'C' | 'E', g: number): void {
  const { geo } = scene
  const c = geo.cum[k]
  const L = geo.len[k]
  const g0 = c / geo.total
  const g1 = (c + L) / geo.total
  if (gn < g0 || gn > g1 + 0.02) {
    at(el, 'opacity', '0')
    at(el, 'stroke-dasharray', `0 ${L}`)
    return
  }
  const fade = gn > g1 ? clamp(1 - (gn - g1) / 0.02, 0, 1) : 1
  const d = clamp(g - c, 0, L)
  const len = Math.min(84, d)
  const off = Math.max(0, d - len)
  at(el, 'stroke-dasharray', `${len.toFixed(1)} ${(L + 6).toFixed(1)}`)
  at(el, 'stroke-dashoffset', (-off).toFixed(1))
  at(el, 'opacity', (fade * 0.9).toFixed(3))
}

/** 冲击波环：cx/cy 可以是坐标，也可以是段名（取该段起点 = 包进入该段的位置）。 */
function ring(
  scene: ClosedLoopScene,
  el: SVGCircleElement,
  gn: number,
  g0: number,
  cx: number | 'A' | 'B' | 'C' | 'D' | 'E' | 'F',
  cy?: number,
): void {
  let x = 0
  let y = 0
  if (typeof cx === 'string') {
    const p = scene.geo.segPt(cx, 0)
    x = p.x
    y = p.y
  } else {
    x = cx
    y = cy ?? 0
  }
  let dt = gn - g0
  if (dt < 0) dt += 1
  if (dt > 0.13) {
    cssVar(el, '--ringOp', '0')
    return
  }
  const p = dt / 0.13
  at(el, 'cx', x.toFixed(1))
  at(el, 'cy', y.toFixed(1))
  at(el, 'r', (4 + 34 * (1 - (1 - p) ** 2)).toFixed(1))
  cssVar(el, '--ringOp', (0.45 * (1 - p)).toFixed(3))
}

/* ── 底部读数 ─────────────────────────────────────────── */
let lastStage = ''
let lastDetail = ''
let lastMetric = ''
let lastMlab = ''
let stageAt = 0
let detailAt = 0
let metricAt = 0
let unitAt = 0
let booted = false

/** 跨圈的前进量：a → b 走了多远（0..1）。 */
function fwd(a: number, b: number): number {
  let d = b - a
  if (d < -0.5) d += 1
  return d
}

export function renderReadout(
  scene: ClosedLoopScene,
  depT: number,
  done: number,
  pSc1: number,
  pSc2: number,
): void {
  const { tl, els, strings } = scene
  const ev = tl
  const s = strings
  let stage: string
  let detail: string
  let metric: string
  let mlab: string
  if (depT < ev.depEndT) {
    stage = s.stages.deploying.stage
    detail = s.stages.deploying.detail
    metric = s.metricVersion
    mlab = s.stages.deploying.label
  } else if (depT < ev.tick) {
    // 回流中：线上只留的那三个数正在往训练飞 —— 这里直接点名它们是什么。
    stage = s.stages.reflow.stage
    detail = s.stages.reflow.detail
    metric = s.metricThree
    mlab = s.stages.reflow.label
  } else if (depT < ev.trainStartT) {
    // 三个数已经落到训练卡上 —— 回路闭合，这一格改说收成什么。
    stage = s.stages.closed.stage
    detail = s.stages.closed.detail
    metric = s.metricThree
    mlab = s.stages.closed.label
  } else if (depT < ev.trainEndT) {
    stage = s.stages.training.stage
    detail = s.stages.training.detail
    metric = `${done}/12`
    mlab = s.stages.training.label
  } else if (depT < ev.evalStartT) {
    stage = s.stages.handoffEval.stage
    detail = s.stages.handoffEval.detail
    metric = s.metricVersion
    mlab = s.stages.handoffEval.label
  } else if (depT < ev.evalEndT) {
    stage = s.stages.evaluating.stage
    detail = s.stages.evaluating.detail
    metric = pSc1 >= 1 && pSc2 >= 1 ? s.metricDelta : s.metricNone
    mlab = s.stages.evaluating.label
  } else {
    stage = s.stages.handoffDeploy.stage
    detail = s.stages.handoffDeploy.detail
    metric = s.metricVersion
    mlab = s.stages.handoffDeploy.label
  }
  txt(els.rdStage, stage)
  txt(els.rdDetail, detail)
  txt(els.rdMetric, metric)
  txt(els.rdMetricLab, mlab)
  if (!booted) {
    booted = true
    lastStage = stage
    lastDetail = detail
    lastMetric = metric
    lastMlab = mlab
    stageAt = depT - 0.02
    detailAt = depT - 0.02
    metricAt = depT - 0.02
    unitAt = depT - 0.02
  } else {
    if (stage !== lastStage) {
      lastStage = stage
      stageAt = depT
    }
    if (detail !== lastDetail) {
      lastDetail = detail
      detailAt = depT
    }
    if (metric !== lastMetric) {
      lastMetric = metric
      metricAt = depT
    }
    if (mlab !== lastMlab) {
      lastMlab = mlab
      unitAt = depT
    }
  }
  // 擦出时长要短于「计数器跳一格」的间隔，否则数字永远停在半路。
  wipe(scene, wipeOf(scene, 'rdStage'), clamp(fwd(stageAt, depT) / 0.016, 0, 1))
  wipe(scene, wipeOf(scene, 'rdDetail'), clamp(fwd(detailAt, depT) / 0.016, 0, 1))
  wipe(scene, wipeOf(scene, 'rdMetric'), clamp(fwd(metricAt, depT) / 0.006, 0, 1))
  wipe(scene, wipeOf(scene, 'rdMetricLab'), clamp(fwd(unitAt, depT) / 0.006, 0, 1))
}

/* ── 数字排版：量了再排 ─────────────────────────────────
   字号一变，横向位置就得跟着让位 —— 数字串是写死的宽度，
   换语言或改断点后必须重量一次。 */
export function layoutNumbers(scene: ClosedLoopScene): void {
  const rows: { ids: SVGTextElement[]; x0: number; x1: number; gap: number }[] = [
    // 训练卡「上一轮线上」：右边界不能到 178 —— 那是 X 光槽的位置。
    { ids: [scene.els.trainArr1, scene.els.trainArr2, scene.els.trainArr3], x0: 38, x1: 133, gap: 6 },
    // 部署卡「线上只留」：卡右边缘 496，留 6 个单位的余量。
    { ids: [scene.els.live1, scene.els.live2, scene.els.live3], x0: 384, x1: 490, gap: 7 },
  ]
  for (const row of rows) {
    const ws: number[] = []
    let total = 0
    for (const el of row.ids) {
      let w = 0
      if (el) {
        try {
          w = el.getBBox().width
        } catch {
          w = 0
        }
      }
      ws.push(w)
      total += w
    }
    const avail = row.x1 - row.x0
    const gap = ws.length > 1 ? Math.max(row.gap, (avail - total) / (ws.length - 1)) : 0
    let x = row.x0
    for (let i = 0; i < row.ids.length; i++) {
      const el = row.ids[i]
      if (!el) continue
      at(el, 'x', x.toFixed(1))
      x += (ws[i] ?? 0) + gap
    }
  }
  clearTextBoxCache()

  // 闸门牌：牌宽跟着牌面文字走（中文四个字只要 80，英文整句要更宽）。
  // 写 --gcw / --gcx 而不是改 x / width：CSS 几何属性会盖掉表现属性。
  const front = scene.els.gateFront.querySelector('text')
  const back = scene.els.gateBack.querySelector('text')
  let gw = 0
  for (const t of [front, back]) {
    if (!t) continue
    try {
      gw = Math.max(gw, t.getBBox().width)
    } catch {
      /* 量不到就用默认牌宽 */
    }
  }
  const cardW = Math.max(80, Math.ceil(gw + 16))
  cssVar(scene.els.gateCard, '--gcw', `${cardW}px`)
  cssVar(scene.els.gateCard, '--gcx', `${(-cardW / 2).toFixed(1)}px`)
}

/* ── 擦出项表（位置与锚点来自原版，节点在建场时一次绑好） ── */
const wipeOf = (scene: ClosedLoopScene, key: WipeKey): Wipe => scene.wipes[key]
