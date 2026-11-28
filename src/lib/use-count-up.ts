import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

const DURATION_MS = 700

export function useCountUp(target: number): number {
  const reduced = prefersReducedMotion()
  const [display, setDisplay] = useState(0)
  const fromRef = useRef(0)

  useEffect(() => {
    if (reduced) return
    const from = fromRef.current
    if (from === target) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS)
      const eased = 1 - Math.pow(1 - t, 3)
      const value = from + (target - from) * eased
      fromRef.current = value
      setDisplay(value)
      if (t < 1) raf = requestAnimationFrame(tick)
      else {
        fromRef.current = target
        setDisplay(target)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, reduced])

  return Math.round(reduced ? target : display)
}
