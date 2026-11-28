
export const SEG_KEYS = ['E', 'F', 'A', 'B', 'C', 'D'] as const
export type SegKey = (typeof SEG_KEYS)[number]

export const SEG_PATHS: Record<SegKey, string> = {
  F: 'M160 76 L 160 176',
  A: 'M160 176 L 160 250',
  B: 'M160 250 L 160 368',
  C: 'M160 368 C 240 368 268 254 352 254',
  D: 'M352 254 L 352 172 Q 352 142 382 142',
  E: 'M382 142 C 372 76 300 28 210 30 C 168 31 160 50 160 76',
}

const V_PLATEAU: Record<SegKey, number> = { F: 44, A: 132, B: 44, C: 146, D: 44, E: 62 }
const V_BLEND = 16
export const CYCLE_SEC = 14

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, p: number): number => a + (b - a) * p
export const smooth = (p: number): number => p * p * (3 - 2 * p)
export const wrap = (v: number, m: number): number => ((v % m) + m) % m

export function ramp(t: number, a: number, b: number, p0: number, p1: number): number {
  if (t < a) return 0
  if (t > b) return 1
  return clamp(((t - a) / (b - a) - p0) / (p1 - p0), 0, 1)
}

export function phaseT(t: number, a: number, b: number): number {
  const len = b - a > 0 ? b - a : 1
  return clamp(wrap(t - a, 1) / len, 0, 1)
}

export function winBox(t: number, a: number, b: number, soft: number): number {
  const len = wrap(b - a, 1) > 0 ? wrap(b - a, 1) : 1
  const d = wrap(t - a, 1)
  return Math.min(ramp(d, 0, soft, 0, 1), 1 - ramp(d, len - soft, len, 0, 1))
}

export type Pt = { x: number; y: number }
export type Sample = Pt & { tx: number; ty: number; k: SegKey; u: number }

export type Geometry = {
  total: number
  len: Record<SegKey, number>
  cum: Record<SegKey, number>
  sample: (g: number) => Sample
  segPt: (k: SegKey, u: number) => Pt
  segTan: (k: SegKey, u: number) => Pt
  gnOf: (k: SegKey, u: number) => number
  gAtTime: (sec: number) => number
  timeOfGn: (gn: number) => number
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const N_SEG = 280

const num = (a: Float64Array, i: number): number => a[i] as number

export function buildGeometry(svg: SVGSVGElement): Geometry {
  const defs = svg.querySelector('defs')
  if (!defs) throw new Error('closed loop: <defs> not found')

  const paths = {} as Record<SegKey, SVGPathElement>
  for (const k of SEG_KEYS) {
    const el = document.createElementNS(SVG_NS, 'path')
    el.setAttribute('d', SEG_PATHS[k])
    el.setAttribute('fill', 'none')
    el.setAttribute('stroke', 'none')
    el.setAttribute('id', `closedLoopGeom${k}`)
    defs.appendChild(el)
    paths[k] = el
  }

  const len = {} as Record<SegKey, number>
  const cum = {} as Record<SegKey, number>
  let total = 0
  for (const k of SEG_KEYS) {
    len[k] = paths[k].getTotalLength()
    cum[k] = total
    total += len[k]
  }

  const phaseIdx = (g: number): number => {
    const gg = wrap(g, total)
    for (let i = 0; i < SEG_KEYS.length; i++) {
      const k = SEG_KEYS[i] as SegKey
      if (gg <= cum[k] + len[k] || i === SEG_KEYS.length - 1) return i
    }
    return SEG_KEYS.length - 1
  }
  const speedAt = (g: number): number => {
    const gg = wrap(g, total)
    const i = phaseIdx(gg)
    const k = SEG_KEYS[i] as SegKey
    const c = cum[k]
    const L = len[k]
    const v = V_PLATEAU[k]
    const dS = gg - c
    const dE = c + L - gg
    const prev = SEG_KEYS[(i - 1 + SEG_KEYS.length) % SEG_KEYS.length] as SegKey
    const next = SEG_KEYS[(i + 1) % SEG_KEYS.length] as SegKey
    const midIn = (V_PLATEAU[prev] + v) / 2
    const midOut = (v + V_PLATEAU[next]) / 2
    if (dS < V_BLEND && dE < V_BLEND) return lerp(midIn, midOut, dS / L)
    if (dS < V_BLEND) return lerp(midIn, v, smooth(dS / V_BLEND))
    if (dE < V_BLEND) return lerp(midOut, v, smooth(dE / V_BLEND))
    return v
  }

  const nPts = SEG_KEYS.length * N_SEG
  const gx = new Float64Array(nPts)
  const gy = new Float64Array(nPts)
  const segStart = {} as Record<SegKey, number>
  {
    let idx = 0
    for (const k of SEG_KEYS) {
      segStart[k] = idx
      const L = len[k]
      for (let i = 0; i < N_SEG; i++) {
        const p = paths[k].getPointAtLength((i / N_SEG) * L)
        gx[idx] = p.x
        gy[idx] = p.y
        idx++
      }
    }
  }

  const sample = (g: number): Sample => {
    const gg = wrap(g, total)
    const i = phaseIdx(gg)
    const k = SEG_KEYS[i] as SegKey
    const u = (gg - cum[k]) / len[k]
    const fi = u * N_SEG
    const base = segStart[k] + Math.floor(fi)
    const i0 = base >= nPts ? nPts - 1 : base
    const f = fi - Math.floor(fi)
    const i1 = i0 + 1 >= nPts ? 0 : i0 + 1
    const im = i0 - 1 < 0 ? nPts - 1 : i0 - 1
    return {
      x: num(gx, i0) + (num(gx, i1) - num(gx, i0)) * f,
      y: num(gy, i0) + (num(gy, i1) - num(gy, i0)) * f,
      tx: num(gx, i1) - num(gx, im),
      ty: num(gy, i1) - num(gy, im),
      k,
      u,
    }
  }

  const segPt = (k: SegKey, u: number): Pt => paths[k].getPointAtLength(clamp(u, 0, 1) * len[k])
  const segTan = (k: SegKey, u: number): Pt => {
    const L = len[k]
    const d = clamp(u, 0, 1) * L
    const a = paths[k].getPointAtLength(clamp(d - 1.4, 0, L))
    const b = paths[k].getPointAtLength(clamp(d + 1.4, 0, L))
    return { x: b.x - a.x, y: b.y - a.y }
  }
  const gnOf = (k: SegKey, u: number): number => (cum[k] + u * len[k]) / total

  const NB = 1800
  const ttab = new Float64Array(NB + 1)
  {
    const dg = total / NB
    let acc = 0
    for (let i = 0; i < NB; i++) {
      acc += dg / speedAt((i + 0.5) * dg)
      ttab[i + 1] = acc
    }
    const k = CYCLE_SEC / acc
    for (let j = 0; j <= NB; j++) ttab[j] = num(ttab, j) * k
  }
  const gAtTime = (sec: number): number => {
    const tc = wrap(sec, CYCLE_SEC)
    let lo = 0
    let hi = NB
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (num(ttab, mid + 1) <= tc) lo = mid + 1
      else hi = mid
    }
    const i = Math.min(lo, NB - 1)
    const span = num(ttab, i + 1) - num(ttab, i)
    const f = span > 0 ? (tc - num(ttab, i)) / span : 0
    return ((i + f) / NB) * total
  }
  const timeOfGn = (gn: number): number => {
    const target = wrap(gn, 1) * total
    let lo = 0
    let hi = CYCLE_SEC
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2
      if (gAtTime(mid) < target) lo = mid
      else hi = mid
    }
    return (lo + hi) / 2
  }

  return { total, len, cum, sample, segPt, segTan, gnOf, gAtTime, timeOfGn }
}
