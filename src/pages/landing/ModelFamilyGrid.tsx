import { useEffect, useRef, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useScroll, useVelocity } from 'motion/react'
import { prefersReducedMotion } from '@/lib/motion'
import '../../styles/landing-marquee.css'

const FAMILY_LOGOS: ReadonlyArray<string> = [
  '/media/logos/qwen-color.svg',
  '/media/logos/deepseek-color.svg',
  '/media/logos/zhipu-color.svg',
  '/media/logos/kimi-color.svg',
  '/media/logos/hunyuan-color.svg',
  '/media/logos/minimax-color.svg',
  '/media/logos/meta-color.svg',
  '/media/logos/mistral-color.svg',
  '/media/logos/gemma-color.svg',
  '/media/logos/phi-color.svg',
  '/media/logos/internlm-color.svg',
  '/media/logos/yi-color.svg',
  '/media/logos/baichuan-color.svg',
]

function MarqueeGroup({ models, hidden }: { models: ReadonlyArray<string>; hidden?: boolean }) {
  return (
    <div className="landing-marquee-group landing-marquee-group--inset" aria-hidden={hidden || undefined}>
      {models.map((model, idx) => {
        const logoSrc = FAMILY_LOGOS[idx]
        return (
          <span key={`${model}-${idx}`} className="landing-marquee-brand">
            {logoSrc ? (
              <img
                src={logoSrc}
                alt=""
                aria-hidden="true"
                width={17}
                height={17}
                loading="eager"
                decoding="async"
                className="landing-marquee-logo"
              />
            ) : null}
            <span>{model}</span>
          </span>
        )
      })}
    </div>
  )
}

export function ModelFamilyGrid() {
  const { t } = useTranslation()
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const hoveredRef = useRef(false)
  const wakeRef = useRef<(() => void) | null>(null)
  const { scrollY } = useScroll()
  const scrollVelocity = useVelocity(scrollY)
  const rawModels = t('landing.hero.supportedModels', { returnObjects: true })
  const supportedModels = Array.isArray(rawModels) ? (rawModels as string[]) : []

  const onViewportMove = (event: PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return
    const el = viewportRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--marquee-x', `${Math.round(event.clientX - rect.left)}px`)
    el.style.setProperty('--marquee-a', '1')
    if (!hoveredRef.current) {
      hoveredRef.current = true
      wakeRef.current?.()
    }
  }

  const onViewportLeave = () => {
    viewportRef.current?.style.setProperty('--marquee-a', '0')
    if (hoveredRef.current) {
      hoveredRef.current = false
      wakeRef.current?.()
    }
  }

  useEffect(() => {
    if (prefersReducedMotion()) return
    const track = trackRef.current
    if (!track || typeof track.getAnimations !== 'function') return
    let boost = 0
    let currentRate = 1
    let raf = 0

    const applyRate = (rate: number) => {
      const anims = track.getAnimations()
      for (const anim of anims) {
        try {
          anim.playbackRate = rate
        } catch {
        }
      }
    }

    const settle = () => {
      boost *= 0.9
      if (boost < 0.01) boost = 0
      const baseRate = hoveredRef.current ? 0.14 : 1
      const targetRate = baseRate + boost
      currentRate += (targetRate - currentRate) * 0.11
      applyRate(currentRate)

      if (Math.abs(currentRate - targetRate) > 0.008 || boost > 0.01) {
        raf = requestAnimationFrame(settle)
      } else {
        currentRate = targetRate
        applyRate(currentRate)
        raf = 0
      }
    }

    const wake = () => {
      if (!raf) raf = requestAnimationFrame(settle)
    }
    wakeRef.current = wake

    const unsubscribe = scrollVelocity.on('change', (v) => {
      const nextBoost = Math.min(2.4, Math.abs(v) / 920)
      if (nextBoost > boost) boost = nextBoost
      wake()
    })

    return () => {
      wakeRef.current = null
      unsubscribe()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [scrollVelocity])

  if (supportedModels.length === 0) return null

  return (
    <div
      aria-label={String(t('landing.hero.supportedModelsLabel'))}
      className="mt-12 flex w-full max-w-[980px] flex-col items-center gap-3.5 sm:mt-14"
    >
      <p className="inline-flex max-w-full items-center justify-center gap-3 font-mono text-xs tracking-wide text-enterprise-subtle">
        <span aria-hidden="true" className="landing-hero-hairline hidden sm:inline-block" />
        <span>{t('landing.hero.marqueeKicker')}</span>
        <span aria-hidden="true" className="landing-hero-hairline landing-hero-hairline--right hidden sm:inline-block" />
      </p>
      <div
        ref={viewportRef}
        onPointerMove={onViewportMove}
        onPointerLeave={onViewportLeave}
        className="landing-marquee-viewport landing-marquee-viewport--inset"
      >
        <div ref={trackRef} className="landing-marquee-track">
          <MarqueeGroup models={supportedModels} />
          <MarqueeGroup models={supportedModels} hidden />
        </div>
      </div>
    </div>
  )
}
