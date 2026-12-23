import { useEffect, useRef, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useScroll, useVelocity } from 'motion/react'
import { prefersReducedMotion } from '@/lib/motion'

const FAMILY_LOGOS: ReadonlyArray<string> = [
  '/media/logos/qwen-color.svg',
  '/media/logos/deepseek-color.svg',
  '/media/logos/zhipu-color.svg',
  '/media/logos/kimi-color.svg',
  '/media/logos/hunyuan-color.svg',
  '/media/logos/minimax-color.svg',
  '/media/logos/internlm-color.svg',
  '/media/logos/yi-color.svg',
  '/media/logos/baichuan-color.svg',
  '/media/logos/meta-color.svg',
]

function MarqueeGroup({ models, hidden }: { models: ReadonlyArray<string>; hidden?: boolean }) {
  return (
    <div className="landing-marquee-group" aria-hidden={hidden || undefined}>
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
  }

  const onViewportLeave = () => {
    viewportRef.current?.style.setProperty('--marquee-a', '0')
  }

  useEffect(() => {
    if (prefersReducedMotion()) return
    const track = trackRef.current
    if (!track || typeof track.getAnimations !== 'function') return
    let targetRate = 1
    let currentRate = 1
    let raf = 0

    const settle = () => {
      currentRate += (targetRate - currentRate) * 0.12
      targetRate += (1 - targetRate) * 0.08
      const anims = track.getAnimations()
      for (const anim of anims) {
        try {
          anim.playbackRate = currentRate
        } catch {
        }
      }
      if (Math.abs(currentRate - 1) > 0.015 || Math.abs(targetRate - 1) > 0.015) {
        raf = requestAnimationFrame(settle)
      } else {
        for (const anim of anims) {
          try {
            anim.playbackRate = 1
          } catch {
          }
        }
        raf = 0
      }
    }

    const unsubscribe = scrollVelocity.on('change', (v) => {
      const boost = Math.min(2.6, Math.abs(v) / 900)
      targetRate = 1 + boost
      if (!raf) raf = requestAnimationFrame(settle)
    })

    return () => {
      unsubscribe()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [scrollVelocity])

  if (supportedModels.length === 0) return null

  return (
    <div
      aria-label={String(t('landing.hero.supportedModelsLabel'))}
      className="mt-12 flex w-full max-w-[980px] flex-col items-center gap-3 sm:mt-14"
    >
      <p className="font-mono text-xs tracking-wide text-enterprise-subtle">
        {t('landing.hero.marqueeKicker')}
      </p>
      <div
        ref={viewportRef}
        onPointerMove={onViewportMove}
        onPointerLeave={onViewportLeave}
        className="landing-marquee-viewport"
      >
        <div ref={trackRef} className="landing-marquee-track">
          <MarqueeGroup models={supportedModels} />
          <MarqueeGroup models={supportedModels} hidden />
        </div>
      </div>
    </div>
  )
}
