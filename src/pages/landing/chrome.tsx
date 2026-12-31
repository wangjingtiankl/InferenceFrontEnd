import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { prefersReducedMotion } from '@/lib/motion'
import { EASE_EDITORIAL } from './fx/primitives'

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

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  index,
  titleId,
}: {
  eyebrow: string
  title: string
  subtitle?: string
  align?: 'left' | 'center'
  index?: string
  titleId?: string
}) {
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
      <motion.h2
        id={titleId}
        initial={instant ? false : { opacity: 0, y: 16, filter: 'blur(4px)' }}
        animate={inView ? { opacity: 1, y: 0, filter: 'blur(0px)' } : { opacity: 0, y: 16, filter: 'blur(4px)' }}
        transition={{ duration: 0.56, delay: 0.06, ease: EASE_EDITORIAL }}
        className="mt-3.5 font-serif text-3xl font-semibold leading-[1.14] tracking-[-0.025em] text-enterprise-text text-balance break-words [word-break:keep-all] sm:text-5xl"
      >
        {title}
      </motion.h2>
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
