import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useScroll, useSpring } from 'motion/react'
import { prefersReducedMotion } from '@/lib/motion'
import { EASE_EDITORIAL, SPRING_SNAPPY } from './fx/primitives'

export function useHeadReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  const instant = typeof IntersectionObserver === 'undefined' || prefersReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el || instant) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          io.disconnect()
        }
      },
      { threshold: 0.16 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [instant])
  return { ref, inView: inView || instant }
}

export function useScrolled(threshold = 16): boolean {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      setScrolled(window.scrollY > threshold)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
    }
  }, [threshold])
  return scrolled
}

export function RevealGrid({
  className,
  children,
}: {
  className: string
  children: ReactNode
}) {
  const { ref, inView } = useHeadReveal()
  return (
    <div ref={ref} className={`${className} landing-cells-reveal${inView ? ' landing-head-in' : ''}`}>
      {children}
    </div>
  )
}

export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  })
  return (
    <motion.div
      aria-hidden="true"
      className="landing-scroll-progress landing-scroll-progress-glow"
      style={{ scaleX }}
    />
  )
}

export function useActiveSection(ids: ReadonlyArray<string>): string | null {
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      let current: string | null = null
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.4) current = id
      }
      setActive(current)
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [ids])
  return active
}

export function SectionRail({
  sections,
  navLabel,
  activeId,
  onNavigate,
}: {
  sections: ReadonlyArray<{ id: string; index: string; label: string }>
  navLabel: string
  activeId?: string | null
  onNavigate?: (href: string) => void
}) {
  const active = activeId ?? null
  return (
    <nav aria-label={navLabel} className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-2.5 min-[1360px]:flex print:hidden">
      {sections.map((s) => {
        const isCurrent = active === s.id
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            onClick={() => onNavigate?.(`#${s.id}`)}
            aria-label={s.label}
            aria-current={isCurrent ? 'true' : undefined}
            className="group relative flex items-center gap-2 py-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-enterprise-indigo"
          >
            <span className="pointer-events-none hidden max-w-[10rem] truncate border border-enterprise-border bg-enterprise-surface/95 px-2 py-0.5 font-sans text-xs text-enterprise-text shadow-hairline backdrop-blur-sm group-hover:inline-block group-focus-visible:inline-block">
              {s.label}
            </span>
            <span aria-hidden="true" className="relative flex h-3 w-5 items-center justify-end">
              <span className="h-px w-2.5 bg-enterprise-dim transition-colors group-hover:bg-enterprise-subtle" />
              {isCurrent ? (
                <motion.span
                  layoutId="section-rail-active"
                  transition={SPRING_SNAPPY}
                  className="absolute right-0 h-[2px] w-5 bg-enterprise-indigo"
                />
              ) : null}
            </span>
            <span
              className={`font-mono text-xs tabular-nums leading-none transition-colors ${isCurrent ? 'font-semibold text-enterprise-indigo' : 'text-enterprise-subtle group-hover:text-enterprise-text'}`}
            >
              {s.index}
            </span>
          </a>
        )
      })}
    </nav>
  )
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  index,
  titleId,
  titleLevel = 2,
}: {
  eyebrow: string
  title: string
  subtitle?: string
  align?: 'left' | 'center'
  index?: string
  titleId?: string
  titleLevel?: 1 | 2
}) {
  const TitleTag = titleLevel === 1 ? motion.h1 : motion.h2
  const centered = align === 'center'
  const { ref, inView } = useHeadReveal()
  const instant = typeof IntersectionObserver === 'undefined' || prefersReducedMotion()
  return (
    <div
      ref={ref}
      className={centered ? 'mx-auto max-w-[64ch] text-center' : 'max-w-[68ch]'}
    >
      <motion.div
        initial={instant ? false : { opacity: 0, y: 10 }}
        animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
        transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
        className={`inline-flex items-center gap-2.5 font-mono text-xs tracking-wide text-enterprise-subtle ${centered ? 'justify-center' : ''}`}
        aria-hidden="true"
      >
        {index ? <span className="font-medium tabular-nums text-enterprise-indigo">{index}</span> : null}
        {index ? (
          <motion.span
            initial={instant ? false : { scaleX: 0 }}
            animate={inView ? { scaleX: 1 } : { scaleX: 0 }}
            transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
            style={{ transformOrigin: 'left' }}
            className="h-px w-6 bg-enterprise-indigo/75"
          />
        ) : null}
        <span className="font-sans text-xs font-medium text-enterprise-muted">{eyebrow}</span>
      </motion.div>
      <TitleTag
        id={titleId}
        initial={instant ? false : { opacity: 0, y: 16, filter: 'blur(4px)' }}
        animate={inView ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 16, filter: 'blur(4px)' }}
        transition={{ duration: 0.56, delay: 0.06, ease: EASE_EDITORIAL }}
        className="mt-3.5 font-serif text-3xl font-semibold leading-[1.14] tracking-[-0.025em] text-enterprise-text text-balance break-words [word-break:keep-all] sm:text-5xl"
      >
        {title}
      </TitleTag>
      {subtitle ? (
        <motion.p
          initial={instant ? false : { opacity: 0, y: 12 }}
          animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
          transition={{ duration: 0.52, delay: 0.14, ease: EASE_EDITORIAL }}
          className={`mt-3.5 text-sm leading-7 sm:text-base ${centered ? 'mx-auto max-w-[60ch] text-enterprise-muted' : 'max-w-[58ch] text-enterprise-muted'}`}
        >
          {subtitle}
        </motion.p>
      ) : null}
    </div>
  )
}
