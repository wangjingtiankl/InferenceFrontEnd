// 图纸 chrome 组件族 — SectionHeader/RevealGrid/SectionRail/ScrollProgress/
// useHeadReveal/LocalClock 跨 section 共享。从 Landing.tsx 拆出（#37）。

import { useEffect, useRef, useState, type ReactNode } from 'react'

// 章节头进场：进入视口加 .landing-head-in（一次性）；减弱动效或无 IO 时直接显示。
// 泛型而不是写死 HTMLDivElement —— 观察目标可以是任意容器（收尾块挂的是 ul），这里没有
// 任何 div 专属行为；React 的 ref 属性对 T 不变，写死 div 会逼非 div 调用方包一层多余的 div。
// 默认参数让 `<div ref={ref}>` 的调用点不写类型实参。
export function useHeadReveal<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setInView(true)
      return
    }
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
  }, [])
  return { ref, inView }
}

// 格子群滚动进场容器 — 与章节头 reveal 同一 IO 机制（一次性 .landing-head-in），
// 滚到视口才错落亮起；替换 mount-based 的 landing-stagger（首屏以下的网格不再空放动画）。
export function RevealGrid({
  className,
  role,
  ariaLabel,
  children,
}: {
  className: string
  role?: string
  ariaLabel?: string
  children: ReactNode
}) {
  const { ref, inView } = useHeadReveal()
  return (
    <div ref={ref} role={role} aria-label={ariaLabel} className={`${className} landing-cells-reveal${inView ? ' landing-head-in' : ''}`}>
      {children}
    </div>
  )
}

// 导航底边滚动进度线 — 独立小组件自带 scroll 监听（rAF 节流）：重渲染只发生在
// 这 2px 上，不牵动整页；进度 = scrollY / 可滚动高，直接映射 scaleX（无过渡）。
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

// 右缘分节导航轨 — 图纸图号 01–05 竖排刻度（xl+ 显示）：滚动高亮当前节、点击锚跳。
// 图号与标签都取自 `Landing.tsx` 的 `railSections`（由 LANDING_SECTIONS 派生），
// 轨与章节头不可能各报各的号。同样独立成组件，高亮重渲染不外溢；anchor 原生跳转吃
// 全局 scroll-behavior: smooth（reduced-motion 时全局规则已降级为瞬时）。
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
        // 视口上沿 40% 线压到的最后一个分节即当前节（与 sticky nav 遮住首屏的语义一致）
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
          <span
            aria-hidden="true"
            className={`h-px transition-all duration-base ${active === s.id ? 'w-5 bg-enterprise-indigo' : 'w-2.5 bg-enterprise-dim group-hover:bg-enterprise-subtle'}`}
          />
          <span
            className={`font-mono text-eyebrow tabular-nums leading-none transition-colors ${active === s.id ? 'text-enterprise-indigo' : 'text-enterprise-subtle group-hover:text-enterprise-text'}`}
          >
            {s.index}
          </span>
        </a>
      ))}
    </nav>
  )
}

// 标尺条 LOCAL TIME 格的本机时钟 — 逐秒走字给首屏一个"此刻"锚点；纯本地事实，
// 不虚构任何服务端指标。独立组件：每秒重渲染只落在这一个 span 上。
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

// 章节头统一式：胶囊 eyebrow + 大标题(Source Serif 4+CJK 配对) + subtitle，全章节居中或左对齐。
export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  tone = 'muted',
  index,
  titleId,
  titleClassName,
}: {
  eyebrow: string
  title: string
  subtitle?: string
  align?: 'left' | 'center'
  tone?: 'muted' | 'accent'
  index?: string
  titleId?: string
  titleClassName?: string
}) {
  const centered = align === 'center'
  const { ref, inView } = useHeadReveal()
  return (
    <div
      ref={ref}
      className={`landing-head-reveal ${inView ? 'landing-head-in' : ''} ${centered ? 'mx-auto max-w-[64ch] text-center' : 'max-w-[64ch]'}`}
    >
      <div
        className={`landing-head-pill inline-flex items-center rounded-pill border px-3 py-1 font-mono text-xs tracking-wide ${tone === 'accent' ? 'border-enterprise-indigo text-enterprise-indigo' : 'border-enterprise-border bg-enterprise-surface text-enterprise-subtle'}`}
        aria-hidden="true"
      >
        {/* 图纸图号 — 章节在页面目录中的序号，indigo mono */}
        {index ? <span className="mr-2 text-enterprise-indigo">{index}</span> : null}
        {eyebrow}
      </div>
      {/* keep-all：CJK 标题只在标点/空格处断行（防「控制/台」这类断词）；320px 下确实放不下的
          无标点长题由 break-words 兜底。CTA 传 titleClassName 走自定义宽度/断行，不带此规则。 */}
      <h2
        id={titleId}
        className={`mt-3 font-serif font-semibold leading-tight tracking-tight text-enterprise-text text-balance ${titleClassName ?? 'text-3xl break-words [word-break:keep-all] sm:text-5xl'}`}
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
