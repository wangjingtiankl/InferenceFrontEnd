import { useEffect, useRef } from 'react'
import { useEffectiveTheme } from '@/lib/theme'

const RIDGES = [
  [39, 35, 39, 47, 45, 55, 50, 41, 38, 33, 25],
  [32, 46, 37, 40, 53, 58, 52, 43, 31, 42, 41],
  [25, 33, 49, 56, 55, 63, 56, 52, 44, 32, 38],
  [41, 36, 42, 54, 65, 69, 61, 43, 41, 50, 37],
  [38, 54, 51, 63, 71, 75, 66, 56, 48, 42, 30],
  [35, 42, 55, 72, 75, 80, 70, 63, 60, 51, 46],
  [51, 59, 61, 75, 78, 86, 81, 75, 64, 57, 40],
  [65, 60, 68, 74, 85, 91, 92, 83, 79, 64, 63],
  [69, 76, 81, 88, 94, 101, 99, 92, 83, 78, 69],
]
const DAY = ['rgb(198 220 215)', 'rgb(166 209 201)', 'rgb(121 187 177)', 'rgb(77 161 151)', 'rgb(40 135 131)', 'rgb(26 108 112)', 'rgb(18 86 91)', 'rgb(12 67 75)', 'rgb(8 46 55)']
const NIGHT = ['rgb(57 96 104)', 'rgb(49 94 101)', 'rgb(37 96 106)', 'rgb(22 81 102)', 'rgb(18 63 81)', 'rgb(12 52 65)', 'rgb(9 41 56)', 'rgb(7 30 42)', 'rgb(6 24 32)']

function random(i: number) {
  const f = Math.sin(152.13 * i + 50.2) * 17381.59
  return f - Math.floor(f)
}

function noise(x: number) {
  const a = Math.floor(x), t = x - a, start = random(a)
  return start + (random(a + 1) - start) * t * t * (3 - 2 * t) - 0.5
}

function paint(ctx: CanvasRenderingContext2D, w: number, h: number, night: boolean, closing: boolean) {
  const compact = w < 620, x0 = w * 0.512, y0 = h * (compact ? 0.48 : 0.433)
  if (!closing) {
    const glow = ctx.createRadialGradient(x0, y0, 0, x0, y0, Math.min(w * 0.28, h * 0.87))
    glow.addColorStop(0, night ? 'rgb(166 232 220 / 34%)' : 'rgb(255 199 121 / 40%)')
    glow.addColorStop(0.45, night ? 'rgb(120 199 191 / 13%)' : 'rgb(255 220 172 / 20%)')
    glow.addColorStop(1, night ? 'rgb(99 191 191 / 0%)' : 'rgb(245 195 146 / 0%)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    const fade = ctx.createLinearGradient(0, 0, 0, h * 0.26)
    fade.addColorStop(0, 'transparent')
    fade.addColorStop(1, 'white')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
    const radius = Math.min(w * 0.034, h * 0.061)
    ctx.beginPath()
    ctx.arc(x0, y0, radius, 0, Math.PI * 2)
    ctx.fillStyle = night ? 'rgb(220 253 245)' : 'rgb(255 252 242)'
    ctx.shadowBlur = radius * 1.3
    ctx.shadowColor = night ? 'rgb(145 253 228)' : 'rgb(255 203 131)'
    ctx.fill()
    ctx.shadowBlur = 0
    if (night) {
      ctx.fillStyle = 'rgb(220 255 247 / 53%)'
      for (let i = 0; i < 54; i++) {
        const x = random(171 * i) * w, y = random(62 * i) * h * 0.46
        if (Math.abs(x - x0) < w * 0.2 && y < h * 0.27) continue
        ctx.fillRect(x, y, 1 + random(88 * i), 1)
      }
    }
  }
  const colors = night ? NIGHT : DAY
  const n = Math.ceil(w / 1.6), edge = new Float32Array(n + 1), rough = new Float32Array(n + 1)
  const fog = ctx.createRadialGradient(x0, h * 0.67, 0, x0, h * 0.67, w * 0.55)
  fog.addColorStop(0, night ? 'rgb(153 251 218 / 67%)' : 'rgb(251 255 250 / 97%)')
  fog.addColorStop(0.53, night ? 'rgb(90 199 200 / 31%)' : 'rgb(225 249 242 / 47%)')
  fog.addColorStop(1, 'rgb(255 255 255 / 0%)')
  RIDGES.forEach((points, layer) => {
    for (let i = 0; i <= n; i++) {
      const u = closing ? 1 - i / n : i / n, p = u * 10, j = Math.min(9, Math.floor(p)), t = p - j
      let z = 0, frequency = u * (compact ? 8 : 17), amplitude = 0.127 - 0.006 * layer
      for (let k = 0; k < 7; k++) {
        z += noise(frequency + 89 * layer + 237 * k + (closing ? 30 : 0)) * amplitude
        frequency *= 2
        amplitude *= 0.56
      }
      const y = (points[j]! + (points[j + 1]! - points[j]!) * (t * 0.4 + 0.6 * t * t * (3 - 2 * t))) / 100
      const middle = Math.exp(-((u - 0.52) ** 2) / 0.013)
      rough[i] = z * (1 - 0.54 * middle) * (compact ? 0.61 : 1) * h
      edge[i] = (y + (compact ? 0.04 : 0) + 0.037 * middle) * h + rough[i]!
    }
    function contour(d: number) {
      ctx.beginPath()
      const f = d / h, smooth = Math.min(f * 6, 1) * 0.92
      for (let i = 0; i <= n; i++) {
        const u = i / n
        const offset = d && d * (1 + 0.24 * Math.sin(13 * u + layer + f * 6) + 0.09 * Math.sin(u * 33 + f * 15))
        ctx.lineTo(w * u, edge[i]! + offset - rough[i]! * smooth)
      }
    }
    contour(0)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.closePath()
    ctx.save()
    ctx.clip()
    ctx.fillStyle = colors[layer]!
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = fog
    ctx.globalAlpha = Math.min(1, (8 - layer) / 3.6)
    ctx.fillRect(0, 0, w, h)
    if (layer >= 3) {
      ctx.lineWidth = 0.62
      ctx.strokeStyle = night ? 'rgb(143 249 238)' : 'rgb(186 255 238)'
      for (let k = 0; k < 26; k++) {
        const offset = k * (compact ? 3 : 3.9) + k * k * 0.065
        if (offset > h * 0.55) break
        ctx.globalAlpha = (layer < 5 ? 0.14 : 0.38) * (1 - k / 27)
        contour(offset)
        ctx.stroke()
      }
    }
    ctx.restore()
  })
}

export function HeroLightField({ variant }: { variant: 'hero' | 'closing' }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const theme = useEffectiveTheme()
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const { width, height } = entry.contentRect
      if (!width || !height) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const ratio = Math.min(2, window.devicePixelRatio)
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.scale(canvas.width / width, canvas.height / height)
      paint(ctx, width, height, theme === 'dark', variant === 'closing')
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [theme, variant])
  return <canvas ref={ref} className="ridge-landscape" aria-hidden="true" />
}
