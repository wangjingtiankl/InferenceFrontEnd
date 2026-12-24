import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { motion, useMotionValue, useSpring } from 'motion/react'
import { prefersReducedMotion } from '@/lib/motion'

export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.8 }
export const SPRING_FLUID = { type: 'spring' as const, stiffness: 260, damping: 28, mass: 0.9 }
export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const

export function SpotlightFrame({
  className = '',
  id,
  children,
}: {
  className?: string
  id?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  const stateRef = useRef({ tx: 0, ty: 0, x: 0, y: 0, active: false, raf: 0 })

  useEffect(() => {
    const state = stateRef.current
    return () => {
      if (state.raf) cancelAnimationFrame(state.raf)
    }
  }, [])

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const state = stateRef.current
    state.tx = event.clientX - rect.left
    state.ty = event.clientY - rect.top
    if (!state.active) {
      state.x = state.tx
      state.y = state.ty
      state.active = true
      el.style.setProperty('--spot-a', '1')
    }
    if (!state.raf) {
      const step = () => {
        state.x += (state.tx - state.x) * 0.18
        state.y += (state.ty - state.y) * 0.18
        el.style.setProperty('--spot-x', `${state.x.toFixed(1)}px`)
        el.style.setProperty('--spot-y', `${state.y.toFixed(1)}px`)
        if (Math.abs(state.tx - state.x) > 0.35 || Math.abs(state.ty - state.y) > 0.35) {
          state.raf = requestAnimationFrame(step)
        } else {
          state.raf = 0
        }
      }
      state.raf = requestAnimationFrame(step)
    }
  }

  const onPointerLeave = () => {
    const el = ref.current
    const state = stateRef.current
    state.active = false
    if (state.raf) {
      cancelAnimationFrame(state.raf)
      state.raf = 0
    }
    el?.style.setProperty('--spot-a', '0')
  }

  return (
    <div
      id={id}
      ref={ref}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={`ldg-spotlight ${className}`}
    >
      {children}
    </div>
  )
}

export function MagneticWrap({
  children,
  strength = 0.18,
  maxOffset = 7,
  className = 'inline-flex',
}: {
  children: ReactNode
  strength?: number
  maxOffset?: number
  className?: string
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const x = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.5 })
  const y = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.5 })

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const dx = (event.clientX - (rect.left + rect.width / 2)) * strength
    const dy = (event.clientY - (rect.top + rect.height / 2)) * strength
    rawX.set(Math.max(-maxOffset, Math.min(maxOffset, dx)))
    rawY.set(Math.max(-maxOffset, Math.min(maxOffset, dy)))
  }

  const onPointerLeave = () => {
    rawX.set(0)
    rawY.set(0)
  }

  return (
    <motion.div
      ref={ref}
      style={{ x, y }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      whileTap={{ scale: 0.985 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function RollingNumber({
  value,
  format,
  className,
  durationMs = 460,
}: {
  value: number
  format: (n: number) => string
  className?: string
  durationMs?: number
}) {
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)
  const mountedRef = useRef(false)
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)
  const instant = prefersReducedMotion() || typeof requestAnimationFrame === 'undefined' || isJsdom

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      fromRef.current = value
      return
    }
    if (instant) {
      fromRef.current = value
      return
    }
    const startVal = fromRef.current
    const delta = value - startVal
    if (Math.abs(delta) < 1e-6) return
    let raf = 0
    let startTs = 0
    const step = (ts: number) => {
      if (!startTs) startTs = ts
      const p = Math.min(1, (ts - startTs) / durationMs)
      const eased = 1 - Math.pow(1 - p, 3)
      const current = startVal + delta * eased
      fromRef.current = current
      setDisplay(current)
      if (p < 1) {
        raf = requestAnimationFrame(step)
      } else {
        fromRef.current = value
        setDisplay(value)
      }
    }
    raf = requestAnimationFrame(step)
    return () => {
      if (raf) cancelAnimationFrame(raf)
    }
  }, [value, durationMs, instant])

  return <span className={className}>{format(instant ? value : display)}</span>
}

const HEX_GLYPHS = '0123456789ABCDEF'

export function ScrambleMetric({
  text,
  trigger,
  className,
}: {
  text: string
  trigger: number
  className?: string
}) {
  const [rendered, setRendered] = useState(text)
  const prevTriggerRef = useRef(trigger)
  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)
  const instant = prefersReducedMotion() || typeof requestAnimationFrame === 'undefined' || isJsdom

  useEffect(() => {
    if (prevTriggerRef.current === trigger) return
    prevTriggerRef.current = trigger
    if (instant) return
    let raf = 0
    let startTs = 0
    const totalMs = 420
    const chars = Array.from(text)
    const tick = (ts: number) => {
      if (!startTs) startTs = ts
      const progress = Math.min(1, (ts - startTs) / totalMs)
      const locked = Math.floor(progress * chars.length)
      const next = chars
        .map((ch, idx) => {
          if (idx < locked || ch === ' ' || ch === '-' || ch === '%') return ch
          const seed = Math.floor(ts / 34 + idx * 7) % HEX_GLYPHS.length
          return HEX_GLYPHS[seed] ?? ch
        })
        .join('')
      setRendered(progress >= 1 ? text : next)
      if (progress < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      if (raf) cancelAnimationFrame(raf)
    }
  }, [text, trigger, instant])

  return <span className={className}>{instant ? text : rendered}</span>
}
