import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

/**
 * 数字滚动 — 目标首次到达或变化时，从当前显示值缓动到目标（easeOutCubic）。
 * 返回按 precision 取整的显示值；reduced-motion 直接返回目标值。
 * 只在数据到达/变化后运行 durationMs 毫秒的 rAF，稳态零开销；
 * 调用方把返回值喂进 formatCount/fmtCny 后再进 t() 插值。
 */
export function useCountUp(
  target: number,
  opts: { durationMs?: number; precision?: number } = {},
): number {
  const { durationMs = 700, precision = 0 } = opts
  const reduced = prefersReducedMotion()
  const [display, setDisplay] = useState(() => (reduced ? target : 0))
  const fromRef = useRef(0)

  useEffect(() => {
    if (reduced) {
      fromRef.current = target
      setDisplay(target)
      return
    }
    const from = fromRef.current
    if (from === target) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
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
  }, [target, reduced, durationMs])

  const f = Math.pow(10, precision)
  return Math.round(display * f) / f
}
