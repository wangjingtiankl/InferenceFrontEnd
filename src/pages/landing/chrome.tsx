
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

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
      { threshold: 0.2 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [instant])
  return { ref, inView: inView || instant }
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
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0)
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
  }, [])
  return <div aria-hidden="true" className="landing-scroll-progress" style={{ transform: `scaleX(${progress})` }} />
}

export function SectionRail({
  sections,
  navLabel,
}: {
  sections: ReadonlyArray<{ id: string; index: string; label: string }>
  navLabel: string
}) {
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      let current: string | null = null
      for (const s of sections) {
        const el = document.getElementById(s.id)
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.4) current = s.id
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
  }, [sections])
  return (
    <nav aria-label={navLabel} className="fixed right-2 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-2 xl:flex print:hidden">
      {sections.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          aria-label={s.label}
          aria-current={active === s.id ? 'true' : undefined}
          className="group flex items-center gap-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-enterprise-indigo"
        >
          <span className="pointer-events-none hidden max-w-[10rem] truncate border border-enterprise-border bg-enterprise-surface px-2 py-0.5 font-sans text-xs text-enterprise-text shadow-hairline group-hover:inline-block group-focus-visible:inline-block">
            {s.label}
          </span>
          <span
            aria-hidden="true"
            className={`h-px transition-all duration-base ${active === s.id ? 'w-5 bg-enterprise-indigo' : 'w-2.5 bg-enterprise-dim group-hover:bg-enterprise-subtle'}`}
          />
          <span
            className={`font-sans text-xs tabular-nums leading-none transition-colors ${active === s.id ? 'text-enterprise-indigo' : 'text-enterprise-subtle group-hover:text-enterprise-text'}`}
          >
            {s.index}
          </span>
        </a>
      ))}
    </nav>
  )
}

export function LocalClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const p = (n: number) => String(n).padStart(2, '0')
  return (
    <span className="tabular-nums">
      {p(now.getHours())}:{p(now.getMinutes())}:{p(now.getSeconds())}
    </span>
  )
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
  return (
    <div
      ref={ref}
      className={`landing-head-reveal ${inView ? 'landing-head-in' : ''} ${centered ? 'mx-auto max-w-[64ch] text-center' : 'max-w-[64ch]'}`}
    >
      <div
        className="landing-head-pill inline-flex items-center rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1 font-sans text-xs tracking-wide text-enterprise-subtle"
        aria-hidden="true"
      >
        {index ? <span className="mr-2 text-enterprise-indigo">{index}</span> : null}
        {eyebrow}
      </div>
      <h2
        id={titleId}
        className="mt-3 font-serif font-semibold leading-tight tracking-tight text-enterprise-text text-balance text-3xl break-words [word-break:keep-all] sm:text-5xl"
      >
        {title}
      </h2>
      {subtitle ? (
        <p className={`mt-3 text-sm leading-7 sm:text-base ${centered ? 'mx-auto max-w-[60ch] text-enterprise-muted' : 'text-enterprise-muted'}`}>
          {subtitle}
        </p>
      ) : null}
    </div>
  )
}
