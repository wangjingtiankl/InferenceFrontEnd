import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/lib/motion'
import { drawHorizonSystem, type FieldPalette } from '../fx/horizonArc'

function readPalette(el: HTMLElement): FieldPalette {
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
    coreRgb: get('--ldg-field-core-rgb', '238, 242, 255'),
    isLight: num('--ldg-field-is-light', 0) > 0.5,
    gridAlpha: num('--ldg-field-grid-alpha', 0.14),
    glowAlpha: num('--ldg-field-glow-alpha', 0.26),
  }
}

export function MobileHorizonCanvas({ variant = 'hero' }: { variant?: 'hero' | 'closing' }) {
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
    const interactiveEl = host.closest('section') ?? host
    let palette = readPalette(host)
    let width = 0
    let height = 0
    let visible = true
    let pageVisible = typeof document === 'undefined' ? true : !document.hidden
    let raf = 0
    let pointerX = 0
    let pointerY = 0
    let targetX = 0
    let targetY = 0
    let pointerActive = 0
    let targetActive = 0

    const resize = () => {
      const rect = host.getBoundingClientRect()
      width = Math.max(1, Math.round(rect.width))
      height = Math.max(1, Math.round(rect.height))
      if (!targetX) {
        pointerX = width * 0.5
        targetX = pointerX
        pointerY = height * 0.85
        targetY = pointerY
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height)
      drawHorizonSystem(ctx, {
        width,
        height,
        timeSec,
        palette,
        pointerX,
        pointerY,
        pointerActive,
        isClosing,
        reduced,
      })
    }

    resize()

    const onPointerInput = (event: PointerEvent) => {
      if (reduced || isClosing) return
      const rect = host.getBoundingClientRect()
      targetX = event.clientX - rect.left
      targetY = event.clientY - rect.top
      targetActive = 1
    }

    const onPointerRelease = () => {
      targetActive = 0
    }

    if (!reduced && !isClosing) {
      interactiveEl.addEventListener('pointerdown', onPointerInput, { passive: true })
      interactiveEl.addEventListener('pointermove', onPointerInput, { passive: true })
      interactiveEl.addEventListener('pointerup', onPointerRelease, { passive: true })
      interactiveEl.addEventListener('pointercancel', onPointerRelease, { passive: true })
      interactiveEl.addEventListener('pointerleave', onPointerRelease, { passive: true })
    }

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

    let startTs = 0
    const tick = (ts: number) => {
      if (!visible || !pageVisible) {
        raf = 0
        return
      }
      if (!startTs) startTs = ts
      pointerX += (targetX - pointerX) * 0.16
      pointerY += (targetY - pointerY) * 0.16
      pointerActive += (targetActive - pointerActive) * (targetActive > pointerActive ? 0.18 : 0.05)
      drawFrame((ts - startTs) / 1000)
      raf = requestAnimationFrame(tick)
    }

    const startLoop = () => {
      if (!raf && visible && pageVisible) raf = requestAnimationFrame(tick)
    }

    const stopLoop = () => {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const onVisibilityChange = () => {
      pageVisible = !document.hidden
      if (pageVisible) startLoop()
      else stopLoop()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    const io = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          visible = entries.some((entry) => entry.isIntersecting)
          if (visible) startLoop()
          else stopLoop()
        }, { threshold: 0.01 })
      : null
    io?.observe(host)
    startLoop()

    return () => {
      stopLoop()
      io?.disconnect()
      themeObserver?.disconnect()
      resizeObserver?.disconnect()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (!isClosing) {
        interactiveEl.removeEventListener('pointerdown', onPointerInput)
        interactiveEl.removeEventListener('pointermove', onPointerInput)
        interactiveEl.removeEventListener('pointerup', onPointerRelease)
        interactiveEl.removeEventListener('pointercancel', onPointerRelease)
        interactiveEl.removeEventListener('pointerleave', onPointerRelease)
      }
    }
  }, [variant])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-horizon-variant={variant}
      className="ldg-field-canvas"
    />
  )
}
