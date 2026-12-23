import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

type Palette = {
  gridRgb: string
  indigoRgb: string
  deepRgb: string
  mintRgb: string
  gridAlpha: number
  glowAlpha: number
}

function readPalette(el: HTMLElement): Palette {
  const style = getComputedStyle(el)
  const get = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  const num = (name: string, fallback: number) => {
    const parsed = Number.parseFloat(style.getPropertyValue(name))
    return Number.isFinite(parsed) ? parsed : fallback
  }
  return {
    gridRgb: get('--ldg-field-grid-rgb', '148, 163, 184'),
    indigoRgb: get('--ldg-field-indigo-rgb', '129, 140, 248'),
    deepRgb: get('--ldg-field-deep-rgb', '79, 70, 229'),
    mintRgb: get('--ldg-field-mint-rgb', '52, 211, 153'),
    gridAlpha: num('--ldg-field-grid-alpha', 0.14),
    glowAlpha: num('--ldg-field-glow-alpha', 0.26),
  }
}

type Pulse = {
  offset: number
  speed: number
  width: number
  mint: boolean
  yBias: number
}

const PULSES: ReadonlyArray<Pulse> = [
  { offset: 0.08, speed: 0.082, width: 0.14, mint: false, yBias: 0 },
  { offset: 0.48, speed: 0.064, width: 0.11, mint: true, yBias: 18 },
  { offset: 0.78, speed: 0.095, width: 0.09, mint: false, yBias: -14 },
]

type HotNode = {
  x: number
  y: number
  near: number
}

type Ripple = {
  x: number
  y: number
  bornSec: number
}

export function HeroLightField({ variant = 'hero' }: { variant?: 'hero' | 'closing' }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const host = canvas.parentElement
    if (!host) return
    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return

    let ctx: CanvasRenderingContext2D | null = null
    try {
      ctx = canvas.getContext('2d')
    } catch {
      return
    }
    if (!ctx) return

    const reduced = prefersReducedMotion()
    const isClosing = variant === 'closing'
    let palette = readPalette(host)
    let width = 0
    let height = 0
    let dpr = 1
    let visible = true
    let raf = 0

    const pointer = {
      tx: 0.5,
      ty: 0.44,
      x: 0.5,
      y: 0.44,
      active: 0,
      targetActive: 0,
    }
    const ripples: Ripple[] = []
    let latestTimeSec = 0

    const resize = () => {
      const rect = host.getBoundingClientRect()
      width = Math.max(1, Math.round(rect.width))
      height = Math.max(1, Math.round(rect.height))
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const drawFrame = (timeSec: number) => {
      latestTimeSec = timeSec
      ctx.clearRect(0, 0, width, height)
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (timeSec - ripples[i]!.bornSec > 1.35) ripples.splice(i, 1)
      }

      const px = pointer.x * width
      const py = pointer.y * height
      const driftX = Math.sin(timeSec * 0.28) * width * 0.06
      const driftY = Math.cos(timeSec * 0.22) * height * 0.035

      const baseGlow = isClosing ? palette.glowAlpha * 0.72 : palette.glowAlpha
      const horizonY = isClosing ? height * 0.96 : height * 0.94

      const gMain = ctx.createRadialGradient(
        width * 0.5 + driftX,
        horizonY + driftY,
        0,
        width * 0.5 + driftX,
        horizonY,
        Math.max(width * 0.54, height * 0.72),
      )
      gMain.addColorStop(0, `rgba(${palette.deepRgb}, ${baseGlow})`)
      gMain.addColorStop(0.45, `rgba(${palette.indigoRgb}, ${baseGlow * 0.34})`)
      gMain.addColorStop(1, `rgba(${palette.indigoRgb}, 0)`)
      ctx.fillStyle = gMain
      ctx.fillRect(0, 0, width, height)

      const gMint = ctx.createRadialGradient(
        width * 0.64 - driftX * 1.15,
        horizonY - height * 0.06,
        0,
        width * 0.64 - driftX * 1.15,
        horizonY,
        Math.max(width * 0.32, height * 0.48),
      )
      gMint.addColorStop(0, `rgba(${palette.mintRgb}, ${baseGlow * 0.32})`)
      gMint.addColorStop(1, `rgba(${palette.mintRgb}, 0)`)
      ctx.fillStyle = gMint
      ctx.fillRect(0, 0, width, height)

      if (pointer.active > 0.01) {
        const gCursor = ctx.createRadialGradient(px, py, 0, px, py, 340)
        gCursor.addColorStop(0, `rgba(${palette.indigoRgb}, ${0.18 * pointer.active})`)
        gCursor.addColorStop(0.5, `rgba(${palette.deepRgb}, ${0.06 * pointer.active})`)
        gCursor.addColorStop(1, `rgba(${palette.indigoRgb}, 0)`)
        ctx.fillStyle = gCursor
        ctx.fillRect(0, 0, width, height)
      }

      const spacing = width < 640 ? 44 : 42
      const cols = Math.ceil(width / spacing) + 1
      const rows = Math.ceil(height / spacing) + 1
      const startX = (width - (cols - 1) * spacing) * 0.5
      const startY = (height - (rows - 1) * spacing) * 0.5
      const radius = isClosing ? 190 : 240
      const radiusSq = radius * radius
      const hotNodes: HotNode[] = []

      const scanCycle = isClosing ? -1 : ((timeSec * 0.145) % 1.35)
      const scanOriginX = width * 0.5
      const scanOriginY = height * 1.06
      const scanMaxR = Math.hypot(width * 0.62, height * 1.08)
      const scanR = scanCycle * scanMaxR
      const scanBand = 72
      const scanFade = scanCycle > 0 && scanCycle < 1 ? Math.sin(scanCycle * Math.PI) : 0

      if (!isClosing && scanFade > 0.02) {
        ctx.save()
        ctx.strokeStyle = `rgba(${palette.indigoRgb}, ${0.09 * scanFade})`
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.arc(scanOriginX, scanOriginY, scanR, Math.PI, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      for (let r = 0; r < rows; r++) {
        const gy = startY + r * spacing
        const ny = (gy / height - 0.48) * 1.85
        for (let c = 0; c < cols; c++) {
          const gx = startX + c * spacing
          const nx = (gx / width - 0.5) * 1.65
          const radialMask = Math.max(0, 1 - (nx * nx * 0.85 + ny * ny * 0.95))
          if (radialMask <= 0.03) continue

          const dx = gx - px
          const dy = gy - py
          const distSq = dx * dx + dy * dy
          const near = pointer.active > 0.01 && distSq < radiusSq
            ? Math.pow(1 - Math.sqrt(distSq) / radius, 2) * pointer.active
            : 0

          let scanHit = 0
          if (scanFade > 0.02) {
            const distScan = Math.hypot(gx - scanOriginX, gy - scanOriginY)
            const deltaScan = Math.abs(distScan - scanR)
            if (deltaScan < scanBand) {
              const bandFactor = 1 - deltaScan / scanBand
              scanHit = bandFactor * bandFactor * scanFade * 0.34
            }
          }

          let rippleHit = 0
          for (const rp of ripples) {
            const age = timeSec - rp.bornSec
            const rpR = age * 310
            const rpDist = Math.hypot(gx - rp.x, gy - rp.y)
            const rpDelta = Math.abs(rpDist - rpR)
            if (rpDelta < 54) {
              const fade = Math.max(0, 1 - age / 1.35)
              const band = 1 - rpDelta / 54
              rippleHit = Math.max(rippleHit, band * band * fade * 0.65)
            }
          }

          const wave = Math.sin(gx * 0.012 + gy * 0.01 - timeSec * 1.15) * 0.5 + 0.5
          const pull = near * 8.5
          const invDist = distSq > 1 ? 1 / Math.sqrt(distSq) : 0
          const x = gx - dx * invDist * pull
          const y = gy - dy * invDist * pull

          if (near > 0.24 && hotNodes.length < 18) {
            hotNodes.push({ x, y, near })
          }

          const isMajor = (r + c) % 4 === 0
          const excite = Math.max(near, scanHit, rippleHit)
          const alpha = radialMask * (palette.gridAlpha * (0.45 + 0.55 * wave) + near * 0.62 + scanHit * 0.72 + rippleHit * 0.85)

          if (excite > 0.12 || isMajor) {
            const arm = isMajor ? 2.4 + excite * 3.2 : 1.5 + excite * 3
            ctx.strokeStyle = excite > 0.14
              ? `rgba(${palette.indigoRgb}, ${Math.min(0.88, alpha * 1.5)})`
              : `rgba(${palette.gridRgb}, ${alpha})`
            ctx.lineWidth = excite > 0.25 ? 1.15 : 0.9
            ctx.beginPath()
            ctx.moveTo(x - arm, y)
            ctx.lineTo(x + arm, y)
            ctx.moveTo(x, y - arm)
            ctx.lineTo(x, y + arm)
            ctx.stroke()
          } else {
            ctx.fillStyle = `rgba(${palette.gridRgb}, ${alpha})`
            ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6)
          }
        }
      }

      if (pointer.active > 0.04 && hotNodes.length > 0) {
        ctx.lineWidth = 0.85
        for (let i = 0; i < hotNodes.length; i++) {
          const a = hotNodes[i]!
          const distCursor = Math.hypot(a.x - px, a.y - py)
          if (distCursor < 118) {
            const lineAlpha = (1 - distCursor / 118) * 0.26 * pointer.active
            ctx.strokeStyle = `rgba(${palette.indigoRgb}, ${lineAlpha})`
            ctx.beginPath()
            ctx.moveTo(px, py)
            ctx.lineTo(a.x, a.y)
            ctx.stroke()
          }
          for (let j = i + 1; j < hotNodes.length; j++) {
            const b = hotNodes[j]!
            const distPair = Math.hypot(a.x - b.x, a.y - b.y)
            if (distPair < 64) {
              const pairAlpha = Math.min(a.near, b.near) * 0.28 * pointer.active
              ctx.strokeStyle = `rgba(${palette.indigoRgb}, ${pairAlpha})`
              ctx.beginPath()
              ctx.moveTo(a.x, a.y)
              ctx.lineTo(b.x, b.y)
              ctx.stroke()
            }
          }
        }

        if (!isClosing) {
          const ringR = 14 + (1 - pointer.active) * 6
          const tick = 4
          ctx.save()
          ctx.translate(px, py)
          ctx.strokeStyle = `rgba(${palette.indigoRgb}, ${0.34 * pointer.active})`
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(-ringR, -ringR + tick)
          ctx.lineTo(-ringR, -ringR)
          ctx.lineTo(-ringR + tick, -ringR)
          ctx.moveTo(ringR - tick, -ringR)
          ctx.lineTo(ringR, -ringR)
          ctx.lineTo(ringR, -ringR + tick)
          ctx.moveTo(-ringR, ringR - tick)
          ctx.lineTo(-ringR, ringR)
          ctx.lineTo(-ringR + tick, ringR)
          ctx.moveTo(ringR - tick, ringR)
          ctx.lineTo(ringR, ringR)
          ctx.lineTo(ringR, ringR - tick)
          ctx.stroke()
          ctx.restore()
        }
      }

      for (const rp of ripples) {
        const age = timeSec - rp.bornSec
        const rpR = age * 310
        const fade = Math.max(0, 1 - age / 1.35)
        ctx.strokeStyle = `rgba(${palette.indigoRgb}, ${fade * fade * 0.32})`
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.arc(rp.x, rp.y, rpR, 0, Math.PI * 2)
        ctx.stroke()
      }

      if (!isClosing) {
        if (width >= 1024) {
          const halfRail = Math.min(width * 0.5, 580)
          const leftRailX = Math.round(width * 0.5 - halfRail) + 0.5
          const rightRailX = Math.round(width * 0.5 + halfRail) - 0.5
          const beamLen = 96
          const leftY = ((timeSec * 0.14) % 1.35 - 0.2) * height
          const rightY = ((1 - ((timeSec * 0.11 + 0.45) % 1.35)) + 0.15) * height

          const drawRailBeam = (rx: number, yCenter: number, rgb: string) => {
            const grad = ctx.createLinearGradient(rx, yCenter - beamLen, rx, yCenter + beamLen)
            grad.addColorStop(0, `rgba(${rgb}, 0)`)
            grad.addColorStop(0.5, `rgba(${rgb}, 0.55)`)
            grad.addColorStop(1, `rgba(${rgb}, 0)`)
            ctx.strokeStyle = grad
            ctx.lineWidth = 1.4
            ctx.beginPath()
            ctx.moveTo(rx, yCenter - beamLen)
            ctx.lineTo(rx, yCenter + beamLen)
            ctx.stroke()
          }

          drawRailBeam(leftRailX, leftY, palette.indigoRgb)
          drawRailBeam(rightRailX, rightY, palette.mintRgb)

          const anchorPulse = 0.45 + 0.35 * Math.sin(timeSec * 2.1)
          for (const [ax, rgb] of [[leftRailX, palette.indigoRgb], [rightRailX, palette.mintRgb]] as const) {
            const ay = height - 1
            const glow = ctx.createRadialGradient(ax, ay, 0, ax, ay, 22)
            glow.addColorStop(0, `rgba(${rgb}, ${0.55 * anchorPulse})`)
            glow.addColorStop(1, `rgba(${rgb}, 0)`)
            ctx.fillStyle = glow
            ctx.beginPath()
            ctx.arc(ax, ay, 22, Math.PI, Math.PI * 2)
            ctx.fill()
          }
        }

        const arcLeft = width * -0.06
        const arcRight = width * 1.06
        const arcY = height * 0.985
        const ctrlY = height * 0.72

        const quadPoint = (t: number, yBias: number) => {
          const mt = 1 - t
          const x = mt * mt * arcLeft + 2 * mt * t * (width * 0.5) + t * t * arcRight
          const y = mt * mt * (arcY + yBias) + 2 * mt * t * (ctrlY + yBias) + t * t * (arcY + yBias)
          return { x, y }
        }

        for (const pulse of PULSES) {
          const head = (pulse.offset + timeSec * pulse.speed) % 1.24 - 0.12
          const steps = 18
          for (let i = 0; i < steps; i++) {
            const frac = i / steps
            const t0 = head - frac * pulse.width
            const t1 = head - ((i + 1) / steps) * pulse.width
            if (t0 < 0 || t1 > 1) continue
            const p0 = quadPoint(Math.max(0, Math.min(1, t0)), pulse.yBias)
            const p1 = quadPoint(Math.max(0, Math.min(1, t1)), pulse.yBias)
            const segAlpha = (1 - frac) * (1 - frac) * 0.75
            ctx.strokeStyle = pulse.mint
              ? `rgba(${palette.mintRgb}, ${segAlpha})`
              : `rgba(${palette.indigoRgb}, ${segAlpha})`
            ctx.lineWidth = 1.2 + (1 - frac) * 1.4
            ctx.beginPath()
            ctx.moveTo(p0.x, p0.y)
            ctx.lineTo(p1.x, p1.y)
            ctx.stroke()
          }

          if (head >= 0 && head <= 1) {
            const pt = quadPoint(head, pulse.yBias)
            const rgb = pulse.mint ? palette.mintRgb : palette.indigoRgb
            const halo = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, 16)
            halo.addColorStop(0, `rgba(${rgb}, 0.85)`)
            halo.addColorStop(0.4, `rgba(${rgb}, 0.28)`)
            halo.addColorStop(1, `rgba(${rgb}, 0)`)
            ctx.fillStyle = halo
            ctx.beginPath()
            ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      pointer.tx = (event.clientX - rect.left) / rect.width
      pointer.ty = (event.clientY - rect.top) / rect.height
      pointer.targetActive = 1
    }

    const onPointerLeave = () => {
      pointer.targetActive = 0
    }

    const onPointerDown = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      if (ripples.length >= 3) ripples.shift()
      ripples.push({ x: event.clientX - rect.left, y: event.clientY - rect.top, bornSec: latestTimeSec })
    }

    resize()

    const themeObserver = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
          palette = readPalette(host)
          if (reduced) drawFrame(0)
        })
      : null
    themeObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          resize()
          if (reduced) drawFrame(0)
        })
      : null
    resizeObserver?.observe(host)

    if (reduced) {
      drawFrame(0)
      return () => {
        themeObserver?.disconnect()
        resizeObserver?.disconnect()
      }
    }

    host.addEventListener('pointermove', onPointerMove, { passive: true })
    host.addEventListener('pointerleave', onPointerLeave, { passive: true })
    host.addEventListener('pointerdown', onPointerDown, { passive: true })

    let startTs = 0
    const tick = (ts: number) => {
      if (!visible) {
        raf = 0
        return
      }
      if (!startTs) startTs = ts
      pointer.x += (pointer.tx - pointer.x) * 0.085
      pointer.y += (pointer.ty - pointer.y) * 0.085
      pointer.active += (pointer.targetActive - pointer.active) * 0.08
      drawFrame((ts - startTs) / 1000)
      raf = requestAnimationFrame(tick)
    }

    const startLoop = () => {
      if (!raf && visible) raf = requestAnimationFrame(tick)
    }

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          visible = entries.some((entry) => entry.isIntersecting)
          if (visible) startLoop()
          else if (raf) {
            cancelAnimationFrame(raf)
            raf = 0
          }
        }, { threshold: 0.01 })
      : null
    io?.observe(host)
    startLoop()

    return () => {
      if (raf) cancelAnimationFrame(raf)
      io?.disconnect()
      themeObserver?.disconnect()
      resizeObserver?.disconnect()
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerleave', onPointerLeave)
      host.removeEventListener('pointerdown', onPointerDown)
    }
  }, [variant])

  return <canvas ref={canvasRef} aria-hidden="true" className="ldg-field-canvas" />
}
