import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

/**
 * 数字滚动 — 目标首次到达或变化时，从当前显示值缓动到目标（easeOutCubic）。
 * 返回取整后的显示值；reduced-motion 直接返回目标值。
 * 只在数据到达/变化后运行 DURATION_MS 毫秒的 rAF，稳态零开销；
 * 调用方把返回值喂进 formatCount/fmtCny 后再进 t() 插值。
 */
const DURATION_MS = 700

export function useCountUp(target: number): number {
  const reduced = prefersReducedMotion()
  const [display, setDisplay] = useState(0)
  const fromRef = useRef(0)

  useEffect(() => {
    // Reduced motion never tweens: the target IS the display value, so there
    // is nothing to schedule and nothing to set.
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
