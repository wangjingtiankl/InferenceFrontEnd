export type FieldPalette = {
  gridRgb: string
  indigoRgb: string
  deepRgb: string
  mintRgb: string
  coreRgb: string
  isLight: boolean
  gridAlpha: number
  glowAlpha: number
}

type CometSpec = {
  offset: number
  speed: number
  tailLen: number
  dir: 1 | -1
  mint: boolean
  intensity: number
}

const HERO_COMETS: ReadonlyArray<CometSpec> = [
  { offset: 0.14, speed: 0.064, tailLen: 0.2, dir: 1, mint: false, intensity: 1 },
  { offset: 0.62, speed: 0.045, tailLen: 0.135, dir: -1, mint: true, intensity: 0.7 },
]

const CLOSING_COMETS: ReadonlyArray<CometSpec> = [
  { offset: 0.22, speed: 0.046, tailLen: 0.155, dir: 1, mint: false, intensity: 0.68 },
]

type CometState = {
  spec: CometSpec
  headT: number
  rgb: string
  edgeEnv: number
  visible: boolean
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

export function drawHorizonSystem(
  ctx: CanvasRenderingContext2D,
  opts: {
    width: number
    height: number
    timeSec: number
    palette: FieldPalette
    pointerX: number
    pointerY: number
    pointerActive: number
    isClosing: boolean
    reduced: boolean
  },
): void {
  const { width, height, timeSec, palette, pointerX, pointerY, pointerActive, isClosing, reduced } = opts

  const span = isClosing
    ? Math.min(Math.max(width * 1.06, 720), 1360)
    : Math.min(Math.max(width * 1.12, 860), 1560)
  const x0 = width * 0.5 - span * 0.5
  const x2 = width * 0.5 + span * 0.5
  const yEnd = height + (isClosing ? 10 : 14)
  const arcLift = isClosing
    ? Math.min(44, Math.max(26, height * 0.09))
    : Math.min(74, Math.max(48, height * 0.086))
  const yApex = height - arcLift
  const cx = width * 0.5
  const cy = 2 * yApex - yEnd

  const pt = (t: number, yOff = 0) => {
    const mt = 1 - t
    const x = x0 + t * span
    const y = mt * mt * yEnd + 2 * mt * t * cy + t * t * yEnd + yOff
    return { x, y }
  }

  const tan = (t: number) => {
    const dx = span
    const dy = 2 * (1 - 2 * t) * (cy - yEnd)
    const len = Math.hypot(dx, dy) || 1
    const tx = dx / len
    const ty = dy / len
    return { tx, ty, nx: -ty, ny: tx }
  }

  const cometsSpec = isClosing ? CLOSING_COMETS : HERO_COMETS
  const comets: CometState[] = cometsSpec.map((spec, idx) => {
    let headT: number
    if (reduced) {
      headT = idx === 0 ? 0.36 : 0.72
    } else {
      const raw = (spec.offset + timeSec * spec.speed) % 1.36
      const modulated = raw + 0.024 * Math.sin(raw * Math.PI * 1.47)
      const cycle = modulated - 0.18
      headT = spec.dir === 1 ? cycle : 1 - cycle
    }
    const clampedHead = clamp01(headT)
    const edgeEnv = Math.pow(Math.sin(clampedHead * Math.PI), 0.58)
    const visible = headT > -spec.tailLen && headT < 1 + spec.tailLen
    return {
      spec,
      headT,
      rgb: spec.mint ? palette.mintRgb : palette.indigoRgb,
      edgeEnv,
      visible,
    }
  })

  let conjT = -1
  let conjStrength = 0
  if (!isClosing && !reduced && comets.length >= 2) {
    const a = comets[0]!
    const b = comets[1]!
    if (a.visible && b.visible) {
      const gap = Math.abs(a.headT - b.headT)
      if (gap < 0.055) {
        conjT = (a.headT + b.headT) * 0.5
        const midEnv = Math.sin(clamp01(conjT) * Math.PI)
        conjStrength = Math.pow(1 - gap / 0.055, 2) * midEnv
      }
    }
  }

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x0, yEnd)
  ctx.quadraticCurveTo(cx, cy, x2, yEnd)
  ctx.lineTo(x2, height + 2)
  ctx.lineTo(x0, height + 2)
  ctx.closePath()
  ctx.clip()

  const isNarrowLight = palette.isLight && width < 1024
  const limbDepth = isClosing ? 48 : 76
  const limbGrad = ctx.createLinearGradient(0, yApex, 0, yApex + limbDepth)
  const limbTop = palette.isLight
    ? (isClosing ? (isNarrowLight ? 0.095 : 0.065) : (isNarrowLight ? 0.145 : 0.095))
    : (isClosing ? 0.09 : 0.15)
  limbGrad.addColorStop(0, `rgba(${palette.indigoRgb}, ${limbTop})`)
  limbGrad.addColorStop(0.38, `rgba(${palette.deepRgb}, ${limbTop * 0.42})`)
  limbGrad.addColorStop(1, `rgba(${palette.deepRgb}, 0)`)
  ctx.fillStyle = limbGrad
  ctx.fillRect(0, yApex, width, limbDepth + 24)
  ctx.restore()

  const bloomGrad = ctx.createLinearGradient(x0, 0, x2, 0)
  const bloomPeak = palette.isLight
    ? (isClosing ? (isNarrowLight ? 0.1 : 0.06) : (isNarrowLight ? 0.165 : 0.11))
    : (isClosing ? 0.08 : 0.15)
  bloomGrad.addColorStop(0, `rgba(${palette.indigoRgb}, 0)`)
  bloomGrad.addColorStop(0.2, `rgba(${palette.indigoRgb}, ${bloomPeak * 0.35})`)
  bloomGrad.addColorStop(0.5, `rgba(${palette.indigoRgb}, ${bloomPeak})`)
  bloomGrad.addColorStop(0.8, `rgba(${palette.indigoRgb}, ${bloomPeak * 0.35})`)
  bloomGrad.addColorStop(1, `rgba(${palette.indigoRgb}, 0)`)

  ctx.beginPath()
  ctx.moveTo(x0, yEnd + 2)
  ctx.quadraticCurveTo(cx, cy + 2, x2, yEnd + 2)
  ctx.strokeStyle = bloomGrad
  ctx.lineWidth = isClosing ? 10 : 18
  ctx.stroke()

  ctx.beginPath()
  ctx.moveTo(x0, yEnd)
  ctx.quadraticCurveTo(cx, cy, x2, yEnd)
  ctx.strokeStyle = bloomGrad
  ctx.lineWidth = isClosing ? 3.5 : 5
  ctx.stroke()

  const trackGrad = ctx.createLinearGradient(x0, 0, x2, 0)
  const trackPeak = palette.isLight
    ? (isClosing ? (isNarrowLight ? 0.42 : 0.3) : (isNarrowLight ? 0.62 : 0.46))
    : (isClosing ? 0.36 : 0.56)
  trackGrad.addColorStop(0, `rgba(${palette.indigoRgb}, 0)`)
  trackGrad.addColorStop(0.15, `rgba(${palette.indigoRgb}, ${trackPeak * 0.35})`)
  trackGrad.addColorStop(0.5, `rgba(${palette.indigoRgb}, ${trackPeak})`)
  trackGrad.addColorStop(0.85, `rgba(${palette.indigoRgb}, ${trackPeak * 0.35})`)
  trackGrad.addColorStop(1, `rgba(${palette.indigoRgb}, 0)`)

  ctx.beginPath()
  ctx.moveTo(x0, yEnd)
  ctx.quadraticCurveTo(cx, cy, x2, yEnd)
  ctx.strokeStyle = trackGrad
  ctx.lineWidth = 1
  ctx.stroke()

  if (!isClosing && pointerActive > 0.02) {
    const tPtr = (pointerX - x0) / span
    if (tPtr > 0.04 && tPtr < 0.96) {
      const arcPt = pt(tPtr)
      const vertDist = Math.abs(pointerY - arcPt.y)
      if (vertDist < 170) {
        const proximity = Math.pow(1 - vertDist / 170, 1.8) * pointerActive
        const halfWin = Math.min(0.14, 150 / span)
        const steps = 22
        ctx.lineCap = 'butt'
        for (let i = 0; i < steps; i++) {
          const f0 = i / steps
          const f1 = (i + 1) / steps
          const tA = clamp01(tPtr - halfWin + f0 * halfWin * 2)
          const tB = clamp01(tPtr - halfWin + f1 * halfWin * 2)
          const mid = (f0 + f1) * 0.5
          const bell = Math.sin(mid * Math.PI)
          const pA = pt(tA)
          const pB = pt(tB)
          ctx.strokeStyle = `rgba(${palette.coreRgb}, ${bell * bell * proximity * (palette.isLight ? 0.38 : 0.48)})`
          ctx.lineWidth = 1.4
          ctx.beginPath()
          ctx.moveTo(pA.x, pA.y)
          ctx.lineTo(pB.x, pB.y)
          ctx.stroke()
        }
        ctx.lineCap = 'round'
      }
    }
  }

  if (!isClosing) {
    const subOffset = 14
    const subGrad = ctx.createLinearGradient(x0, 0, x2, 0)
    const subPeak = palette.isLight ? 0.14 : 0.12
    subGrad.addColorStop(0, `rgba(${palette.gridRgb}, 0)`)
    subGrad.addColorStop(0.22, `rgba(${palette.gridRgb}, ${subPeak * 0.45})`)
    subGrad.addColorStop(0.5, `rgba(${palette.gridRgb}, ${subPeak})`)
    subGrad.addColorStop(0.78, `rgba(${palette.gridRgb}, ${subPeak * 0.45})`)
    subGrad.addColorStop(1, `rgba(${palette.gridRgb}, 0)`)

    ctx.beginPath()
    ctx.moveTo(x0, yEnd + subOffset)
    ctx.quadraticCurveTo(cx, cy + subOffset, x2, yEnd + subOffset)
    ctx.strokeStyle = subGrad
    ctx.lineWidth = 0.75
    ctx.stroke()

    const tickCount = width < 640 ? 25 : 41
    for (let i = 0; i < tickCount; i++) {
      const frac = i / (tickCount - 1)
      const t = 0.09 + frac * 0.82
      const env = Math.sin(frac * Math.PI)
      if (env < 0.08) continue

      let excite = 0
      let exciteRgb = palette.indigoRgb
      for (const c of comets) {
        if (!c.visible) continue
        const dt = Math.abs(t - c.headT)
        if (dt < 0.115) {
          const resp = Math.pow(1 - dt / 0.115, 2) * c.edgeEnv * c.spec.intensity
          if (resp > excite) {
            excite = resp
            exciteRgb = c.rgb
          }
        }
      }
      if (conjStrength > 0.05) {
        const dtConj = Math.abs(t - conjT)
        if (dtConj < 0.1) {
          excite = Math.min(1, excite + Math.pow(1 - dtConj / 0.1, 2) * conjStrength * 0.65)
        }
      }

      const isCenter = i === Math.floor(tickCount / 2)
      const isMajor = i % 5 === 0
      const baseLen = isCenter ? 8 : isMajor ? 5.2 : 2.6
      const tickLen = baseLen + excite * 2.6
      const basePt = pt(t, subOffset)
      const n = tan(t)
      const baseAlpha = env * (isCenter ? 0.36 : isMajor ? 0.24 : 0.12)

      ctx.strokeStyle = excite > 0.08
        ? `rgba(${exciteRgb}, ${Math.min(0.92, baseAlpha + excite * 0.72)})`
        : isCenter
          ? `rgba(${palette.indigoRgb}, ${baseAlpha})`
          : `rgba(${palette.gridRgb}, ${baseAlpha})`
      ctx.lineWidth = isCenter || isMajor || excite > 0.3 ? 1.05 : 0.8
      ctx.beginPath()
      ctx.moveTo(basePt.x - n.nx * 0.5, basePt.y - n.ny * 0.5)
      ctx.lineTo(basePt.x + n.nx * tickLen, basePt.y + n.ny * tickLen)
      ctx.stroke()
    }

    let zenithHit = conjStrength > 0.05 && Math.abs(conjT - 0.5) < 0.1 ? conjStrength : 0
    for (const c of comets) {
      if (!c.visible) continue
      const dt = Math.abs(0.5 - c.headT)
      if (dt < 0.085) {
        zenithHit = Math.max(zenithHit, Math.pow(1 - dt / 0.085, 2) * c.edgeEnv * c.spec.intensity)
      }
    }
    const zenith = pt(0.5)
    const diamondR = 2.6 + zenithHit * 1.1
    ctx.save()
    ctx.translate(zenith.x, zenith.y)
    ctx.fillStyle = `rgba(${palette.isLight ? palette.indigoRgb : palette.coreRgb}, ${0.55 + zenithHit * 0.42})`
    ctx.beginPath()
    ctx.moveTo(0, -diamondR)
    ctx.lineTo(diamondR, 0)
    ctx.lineTo(0, diamondR)
    ctx.lineTo(-diamondR, 0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    if (width >= 1024) {
      const halfRail = Math.min(width * 0.5, 580)
      const rails = [
        Math.round(width * 0.5 - halfRail) + 0.5,
        Math.round(width * 0.5 + halfRail) - 0.5,
      ]
      for (const rx of rails) {
        const tRail = (rx - x0) / span
        if (tRail <= 0.02 || tRail >= 0.98) continue
        const ip = pt(tRail)
        let hit = 0
        let hitRgb = palette.indigoRgb
        for (const c of comets) {
          if (!c.visible) continue
          const dt = Math.abs(tRail - c.headT)
          if (dt < 0.09) {
            const r = Math.pow(1 - dt / 0.09, 2) * c.edgeEnv * c.spec.intensity
            if (r > hit) {
              hit = r
              hitRgb = c.rgb
            }
          }
        }

        if (hit > 0.04) {
          const ringR = 5 + (1 - hit) * 11
          ctx.strokeStyle = `rgba(${hitRgb}, ${hit * 0.46})`
          ctx.lineWidth = 0.9
          ctx.beginPath()
          ctx.arc(ip.x, ip.y, ringR, 0, Math.PI * 2)
          ctx.stroke()
        }

        const arm = 4 + hit * 2.5
        ctx.strokeStyle = hit > 0.1
          ? `rgba(${hitRgb}, ${Math.min(0.95, 0.42 + hit * 0.55)})`
          : `rgba(${palette.indigoRgb}, 0.34)`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(ip.x - arm, ip.y)
        ctx.lineTo(ip.x + arm, ip.y)
        ctx.moveTo(ip.x, ip.y - arm)
        ctx.lineTo(ip.x, ip.y + arm)
        ctx.stroke()

        ctx.fillStyle = hit > 0.15
          ? `rgba(${palette.coreRgb}, ${0.5 + hit * 0.48})`
          : `rgba(${palette.indigoRgb}, 0.55)`
        ctx.fillRect(ip.x - 1.25, ip.y - 1.25, 2.5, 2.5)
      }
    }
  }

  if (!palette.isLight) ctx.globalCompositeOperation = 'lighter'

  for (const c of comets) {
    if (!c.visible) continue
    const { spec, headT, rgb, edgeEnv } = c
    const steps = 54
    const overlap = 0.0014

    ctx.lineCap = 'butt'
    for (let i = 0; i < steps; i++) {
      const f0 = i / steps
      const f1 = (i + 1) / steps
      const t0 = headT - spec.dir * Math.max(0, f0 - overlap) * spec.tailLen
      const t1 = headT - spec.dir * Math.min(1, f1 + overlap) * spec.tailLen
      if ((t0 < 0 && t1 < 0) || (t0 > 1 && t1 > 1)) continue

      const c0 = clamp01(t0)
      const c1 = clamp01(t1)
      const p0 = pt(c0)
      const p1 = pt(c1)
      const segEnv = Math.pow(Math.sin(((c0 + c1) * 0.5) * Math.PI), 0.58)
      const decay = 1 - f0

      const glowAlpha = Math.pow(decay, 2.4) * (palette.isLight ? 0.24 : 0.22) * segEnv * spec.intensity
      if (glowAlpha > 0.004) {
        ctx.strokeStyle = `rgba(${rgb}, ${glowAlpha})`
        ctx.lineWidth = 0.9 + decay * 4.8
        ctx.beginPath()
        ctx.moveTo(p0.x, p0.y)
        ctx.lineTo(p1.x, p1.y)
        ctx.stroke()
      }

      const coreAlpha = Math.pow(decay, 2.6) * (palette.isLight ? 0.88 : 0.95) * segEnv * spec.intensity
      if (coreAlpha > 0.006) {
        const useHotCore = f0 < 0.26 && !palette.isLight
        ctx.strokeStyle = useHotCore
          ? `rgba(${palette.coreRgb}, ${coreAlpha * (1 - f0 * 1.2)})`
          : `rgba(${rgb}, ${coreAlpha})`
        ctx.lineWidth = 0.4 + decay * 1.55
        ctx.beginPath()
        ctx.moveTo(p0.x, p0.y)
        ctx.lineTo(p1.x, p1.y)
        ctx.stroke()
      }
    }
    ctx.lineCap = 'round'

    if (headT > 0.005 && headT < 0.995 && edgeEnv > 0.02) {
      const hp = pt(headT)
      const tg = tan(headT)
      const angle = Math.atan2(tg.ty, tg.tx)
      const headAlpha = edgeEnv * spec.intensity

      ctx.save()
      ctx.translate(hp.x, hp.y)
      ctx.rotate(angle)

      ctx.save()
      ctx.scale(2.7, 0.58)
      const flare = ctx.createRadialGradient(0, 0, 0, 0, 0, 12)
      flare.addColorStop(0, `rgba(${palette.coreRgb}, ${headAlpha * (palette.isLight ? 0.55 : 0.72)})`)
      flare.addColorStop(0.32, `rgba(${rgb}, ${headAlpha * (palette.isLight ? 0.34 : 0.38)})`)
      flare.addColorStop(1, `rgba(${rgb}, 0)`)
      ctx.fillStyle = flare
      ctx.beginPath()
      ctx.arc(0, 0, 12, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      const spikeGrad = ctx.createLinearGradient(-15, 0, 15, 0)
      spikeGrad.addColorStop(0, `rgba(${rgb}, 0)`)
      spikeGrad.addColorStop(0.5, `rgba(${palette.coreRgb}, ${headAlpha * (palette.isLight ? 0.78 : 0.94)})`)
      spikeGrad.addColorStop(1, `rgba(${rgb}, 0)`)
      ctx.strokeStyle = spikeGrad
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.moveTo(-15, 0)
      ctx.lineTo(15, 0)
      ctx.stroke()

      ctx.strokeStyle = `rgba(${palette.coreRgb}, ${headAlpha * (palette.isLight ? 0.42 : 0.52)})`
      ctx.lineWidth = 0.75
      ctx.beginPath()
      ctx.moveTo(0, -3.5)
      ctx.lineTo(0, 3.5)
      ctx.stroke()

      ctx.fillStyle = `rgba(${palette.isLight ? rgb : palette.coreRgb}, ${headAlpha * 0.96})`
      ctx.beginPath()
      ctx.arc(0, 0, 1.65, 0, Math.PI * 2)
      ctx.fill()

      ctx.restore()
    }
  }

  if (conjStrength > 0.03 && conjT > 0.04 && conjT < 0.96) {
    const cp = pt(conjT)
    const cg = tan(conjT)
    const cAngle = Math.atan2(cg.ty, cg.tx)
    ctx.save()
    ctx.translate(cp.x, cp.y)
    ctx.rotate(cAngle)

    ctx.save()
    ctx.scale(2.8, 0.7)
    const glint = ctx.createRadialGradient(0, 0, 0, 0, 0, 18)
    glint.addColorStop(0, `rgba(${palette.coreRgb}, ${conjStrength * (palette.isLight ? 0.55 : 0.72)})`)
    glint.addColorStop(0.45, `rgba(${palette.mintRgb}, ${conjStrength * 0.28})`)
    glint.addColorStop(1, `rgba(${palette.indigoRgb}, 0)`)
    ctx.fillStyle = glint
    ctx.beginPath()
    ctx.arc(0, 0, 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    const cSpike = ctx.createLinearGradient(-22, 0, 22, 0)
    cSpike.addColorStop(0, `rgba(${palette.indigoRgb}, 0)`)
    cSpike.addColorStop(0.5, `rgba(${palette.coreRgb}, ${conjStrength * 0.85})`)
    cSpike.addColorStop(1, `rgba(${palette.mintRgb}, 0)`)
    ctx.strokeStyle = cSpike
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-22, 0)
    ctx.lineTo(22, 0)
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}
