import { useEffect, useRef } from 'react'
import { useEffectiveTheme } from '@/lib/theme'

function render(canvas: HTMLCanvasElement, dark: boolean) {
  const ctx = canvas.getContext('2d')
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (!ctx || !w || !h) return
  const ratio = Math.min(2, window.devicePixelRatio)
  canvas.width = Math.round(w * ratio)
  canvas.height = Math.round(h * ratio)
  ctx.scale(ratio, ratio)
  const compact = w < 760
  const colors = dark ? ['82 129 253', '59 226 216', '175 255 214'] : ['44 86 225', '0 161 165', '60 224 161']
  const strands = compact ? 56 : 116
  for (let side = 0; side < 2; side++) {
    ctx.save()
    if (side) {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
    }
    const span = w * (compact ? 0.74 : 0.54)
    const base = h * (compact ? 0.62 : side ? 0.28 : 0.43)
    for (let layer = 0; layer < 2; layer++) {
      const ink = ctx.createLinearGradient(0, 0, span, 0)
      ink.addColorStop(0, `rgb(${colors[side + layer]} / 90%)`)
      ink.addColorStop(0.28, `rgb(${colors[2 - layer]} / 86%)`)
      ink.addColorStop(0.66, `rgb(${colors[1 - side]} / 44%)`)
      ink.addColorStop(1, `rgb(${colors[0]} / 0%)`)
      ctx.strokeStyle = ink
      for (let i = 0; i <= strands; i++) {
        const u = i / strands
        const a = u * Math.PI
        const fold = Math.sin(a * 1.4 + (side ? 1.3 : 0.1))
        ctx.globalAlpha = (layer ? 0.22 : 0.48) * (0.25 + 0.75 * Math.sin(a))
        ctx.lineWidth = i % 6 ? 0.85 : 1.4
        ctx.beginPath()
        ctx.moveTo(-2, base + h * (0.44 * u - 0.13 + layer * 0.15))
        ctx.bezierCurveTo(span * (0.26 + 0.09 * fold), base - h * (0.34 - u * 0.63 - layer * 0.19),
          span * (0.17 + u * 0.23), h * (1.13 - u * 0.41 + fold * 0.21), span * 0.64, h * (0.73 + fold * 0.14))
        ctx.quadraticCurveTo(span * 0.86, h * (0.58 - u * 0.13), span, h * 0.69)
        ctx.stroke()
      }
    }
    ctx.restore()
  }
}

export function ModelField() {
  const ref = useRef<HTMLCanvasElement>(null)
  const theme = useEffectiveTheme()
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => render(canvas, theme === 'dark'))
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [theme])
  return <canvas className="model-field" ref={ref} aria-hidden="true" />
}
