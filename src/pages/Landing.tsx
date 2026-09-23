import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Terminal,
  Database,
  Search,
  Rocket,
  Layers,
  GraduationCap,
  Wallet,
  Activity,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  Pause,
  Play,
  RotateCcw,
  Copy,
} from 'lucide-react'
import { useAuth } from '@/stores/auth'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { StreamAmbience } from '@/components/StreamAmbience'
import { Starfield } from '@/components/Starfield'
import { Aurora } from '@/components/Aurora'
import { TickerTape } from '@/components/TickerTape'
import { DemoVideoModal } from '@/components/DemoVideoModal'

type Feature = { n: string; title: string; desc: string; bold?: boolean }

const SSE_LINES = [
  '→ curl /v1/chat/completions  -H "Authorization: Bearer sk-..."',
  'data: {"choices":[{"delta":{"content":"Hello"}}]}',
  'data: [DONE]',
] as const

function HeroTerminal({ lines, onCopyEndpoint, onPhaseChange }: { lines: string[]; onCopyEndpoint?: () => void; onPhaseChange?: (ready: boolean) => void }) {
  const { t } = useTranslation()
  const [visibleCount, setVisibleCount] = useState(0)
  const [charCount, setCharCount] = useState(0)
  const [phaseDone, setPhaseDone] = useState(false)
  const [paused, setPaused] = useState(false)
  const [replayKey, setReplayKey] = useState(0)
  const [sseVisible, setSseVisible] = useState(0)
  const prefersReduced = useRef(false)

  useEffect(() => {
    prefersReduced.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced.current) {
      setVisibleCount(lines.length)
      setCharCount(lines[lines.length - 1]?.length ?? 0)
      setPhaseDone(true)
      setSseVisible(SSE_LINES.length)
      return
    }
  }, [lines])

  useEffect(() => {
    if (prefersReduced.current) return
    if (paused) return
    if (phaseDone) {
      const t1 = window.setTimeout(() => setSseVisible((v) => Math.min(v + 1, SSE_LINES.length)), 280)
      if (sseVisible < SSE_LINES.length) return () => window.clearTimeout(t1)
      const t2 = window.setTimeout(() => {
        setVisibleCount(0)
        setCharCount(0)
        setPhaseDone(false)
        setSseVisible(0)
        setReplayKey((k) => k + 1)
      }, 3800)
      return () => window.clearTimeout(t2)
    }
    let idx = visibleCount
    let c = charCount
    const cur = lines[idx] ?? ''
    const isCmd = idx === 0
    const speed = isCmd ? 18 : 22
    const linePause = isCmd ? 260 : 180
    const id = window.setTimeout(() => {
      if (c < cur.length) {
        setCharCount(c + 1)
      } else if (idx < lines.length - 1) {
        setVisibleCount(idx + 1)
        setCharCount(0)
      } else {
        setPhaseDone(true)
        setSseVisible(0)
      }
    }, c < cur.length ? speed : linePause)
    return () => window.clearTimeout(id)
  }, [lines, visibleCount, charCount, phaseDone, paused, sseVisible])

  useEffect(() => {
    onPhaseChange?.(phaseDone)
  }, [phaseDone, onPhaseChange])

  const handleReplay = () => {
    setVisibleCount(0)
    setCharCount(0)
    setPhaseDone(false)
    setSseVisible(0)
    setPaused(false)
    setReplayKey((k) => k + 1)
  }

  return (
    <div className="flex flex-col gap-3" role="region" aria-label={String(t('landing.hero.terminalHint'))}>
      <div
        className="h-[132px] overflow-hidden font-mono text-xs leading-5"
        role="log"
        aria-live="polite"
        aria-atomic="false"
        key={replayKey}
      >
        {lines.map((line, i) => {
          const isCmd = i === 0
          const isHit = line.includes('BlobCache')
          const isReady = line.includes('Ready') || line.includes('11s')
          const isSuccess = line.includes('✓') || line.includes('就绪') || line.includes('ready')
          let cls = 'whitespace-pre overflow-hidden text-ellipsis text-enterprise-muted'
          if (isCmd) cls = 'whitespace-pre overflow-hidden text-ellipsis text-enterprise-text'
          else if (isHit) cls = 'whitespace-pre overflow-hidden text-ellipsis text-enterprise-muted'
          else if (isReady) cls = 'whitespace-pre overflow-hidden text-ellipsis text-enterprise-success'
          else if (isSuccess) cls = 'whitespace-pre overflow-hidden text-ellipsis text-enterprise-success'
          else if (line.includes('●')) cls = 'whitespace-pre overflow-hidden text-ellipsis text-enterprise-muted'
          if (i < visibleCount) return <div key={i} className={cls}>{line}</div>
          if (i === visibleCount) {
            const partial = line.slice(0, charCount)
            const showCursor = !phaseDone && sseVisible === 0
            return (
              <div key={i} className={cls}>
                {partial}
                {showCursor ? (
                  <span
                    className="ml-0.5 inline-block h-3 w-1.5 translate-y-px bg-enterprise-indigo motion-reduce:animate-none"
                    style={{ animation: 'cursor-blink 1s step-end infinite' }}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
            )
          }
          return null
        })}
        {prefersReduced.current ? null : (
          <span className="sr-only">{phaseDone ? String(t('landing.hero.terminal.controls.live')) : ''}</span>
        )}
      </div>

      <div
        className={`relative border bg-white/[0.04] p-3 font-mono text-xs leading-5 transition-all duration-500 ${phaseDone ? 'border-white/10 opacity-100 translate-y-0' : 'border-white/5 opacity-60 translate-y-1'}`}
        aria-live="polite"
      >
        <span className="landing-corner left-0 top-0 border-l border-t" aria-hidden="true" />
        <span className="landing-corner right-0 top-0 border-r border-t" aria-hidden="true" />
        <span className="landing-corner bottom-0 left-0 border-b border-l" aria-hidden="true" />
        <span className="landing-corner bottom-0 right-0 border-b border-r" aria-hidden="true" />
        <div className="truncate text-white/50" title="api.togence.ai/v1/chat/completions">{SSE_LINES[0]}</div>
        <div className="mt-1 space-y-0.5">
          {[SSE_LINES[1], SSE_LINES[2]].map((l, idx) => (
            <div
              key={l}
              className={`transition-all duration-500 ${idx < sseVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1' } ${idx === 0 ? 'text-enterprise-text' : 'text-white/60'}`}
              style={{ transitionDelay: `${idx * 120}ms` }}
            >
              {l}
            </div>
          ))}
        </div>
        <div className={`landing-data-bar mt-3 ${phaseDone && sseVisible >= 2 ? 'opacity-100' : 'opacity-40'}`} aria-hidden="true" />
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          aria-label={paused ? String(t('landing.hero.terminal.controls.play')) : String(t('landing.hero.terminal.controls.pause'))}
          className="inline-flex h-7 items-center gap-1 border border-white/10 bg-white/[0.06] px-2.5 font-mono text-xs text-white/80 hover:border-white/20 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          <span className="hidden sm:inline">{paused ? String(t('landing.hero.terminal.controls.play')) : String(t('landing.hero.terminal.controls.pause'))}</span>
        </button>
        <button
          type="button"
          onClick={handleReplay}
          aria-label={String(t('landing.hero.terminal.controls.replay'))}
          className="inline-flex h-7 items-center gap-1 border border-white/10 bg-white/[0.06] px-2.5 font-mono text-xs text-white/80 hover:border-white/20 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          <RotateCcw className="h-3 w-3" />
          <span className="hidden sm:inline">{String(t('landing.hero.terminal.controls.replay'))}</span>
        </button>
        {onCopyEndpoint ? (
          <button
            type="button"
            onClick={onCopyEndpoint}
            aria-label={String(t('landing.hero.terminal.controls.copyEndpoint'))}
            className="inline-flex h-7 items-center gap-1 border border-white/10 bg-white/[0.06] px-2.5 font-mono text-xs text-white/80 hover:border-white/20 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
          >
            <Copy className="h-3 w-3" />
            <span className="hidden sm:inline">{String(t('landing.hero.terminal.controls.copyEndpoint'))}</span>
          </button>
        ) : null}
        <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs text-white/40" aria-hidden="true">
          <span className={`h-1.5 w-1.5 rounded-full ${phaseDone ? 'bg-enterprise-success' : 'bg-enterprise-indigo landing-status-pulse'}`} />
          {phaseDone && sseVisible >= 2 ? 'streaming' : paused ? 'paused' : 'deploying'}
        </span>
      </div>
    </div>
  )
}


// 章节头进场：进入视口加 .landing-head-in（一次性）；减弱动效或无 IO 时直接显示
function useHeadReveal() {
  const ref = useRef<HTMLDivElement | null>(null)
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

// 章节头统一式：胶囊 eyebrow + 大标题(Geist) + subtitle(mono)，全章节居中。
function SectionHeader({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  tone = 'muted',
  titleId,
  titleClassName,
}: {
  eyebrow: string
  title: string
  subtitle?: string
  align?: 'left' | 'center'
  tone?: 'muted' | 'accent'
  titleId?: string
  titleClassName?: string
}) {
  const centered = align === 'center'
  const { ref, inView } = useHeadReveal()
  return (
    <div
      ref={ref}
      className={`landing-head-reveal ${inView ? 'landing-head-in' : ''} ${centered ? 'mx-auto max-w-[64ch] text-center' : 'max-w-[80ch]'}`}
    >
      <div
        className={`landing-head-pill inline-flex items-center rounded-pill border px-3 py-1 font-mono text-xs tracking-wide ${tone === 'accent' ? 'border-enterprise-indigo text-enterprise-indigo' : 'border-enterprise-border bg-enterprise-surface text-enterprise-subtle'}`}
        aria-hidden="true"
      >
        {eyebrow}
      </div>
      <h2
        id={titleId}
        className={`mt-2 font-medium leading-tight tracking-tight text-enterprise-text ${titleClassName ?? (centered ? 'text-balance text-3xl sm:text-4xl' : 'text-2xl')}`}
        style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif' }}
      >
        {title}
      </h2>
      {subtitle ? (
        <p
          className={`mt-2 text-xs leading-6 ${centered ? 'mx-auto max-w-[56ch] text-enterprise-muted' : 'text-enterprise-subtle'}`}
        >
          {subtitle}
        </p>
      ) : null}
    </div>
  )
}

export function Landing() {
  const { t, i18n } = useTranslation()
  const { user, refresh } = useAuth()
  const [terminalCopied, setTerminalCopied] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const [terminalReady, setTerminalReady] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [announcementClosed, setAnnouncementClosed] = useState(() => {
    try {
      return typeof window !== 'undefined' ? window.sessionStorage.getItem('landing_announcement_closed') === 'true' : false
    } catch {
      return false
    }
  })

  // AuthGate 跳过公开路径 — landing 自己验一次会话，导航才能按登录态切换
  useEffect(() => {
    void refresh()
  }, [refresh])

  const closeAnnouncement = () => {
    setAnnouncementClosed(true)
    try {
      window.sessionStorage.setItem('landing_announcement_closed', 'true')
    } catch {
      // ignore
    }
  }

  // CTA 跑马灯条目 — 全部复用现有文案 key，装饰性循环
  const tickerItems = [
    t('landing.hero.metrics.deploy10x'),
    t('landing.features.01.title'),
    t('landing.hero.metrics.idleZero'),
    t('landing.features.02.title'),
    t('landing.supportedModels'),
    t('landing.features.05.title'),
    t('landing.hero.metrics.noFail'),
    t('landing.features.07.title'),
    t('landing.newUserGift'),
  ]

  const FEATURES: Feature[] = useMemo(
    () => [
      { n: '01', title: t('landing.features.01.title'), desc: t('landing.features.01.desc') },
      { n: '02', title: t('landing.features.02.title'), desc: t('landing.features.02.desc') },
      { n: '03', title: t('landing.features.03.title'), desc: t('landing.features.03.desc'), bold: true },
      { n: '04', title: t('landing.features.04.title'), desc: t('landing.features.04.desc') },
      { n: '05', title: t('landing.features.05.title'), desc: t('landing.features.05.desc') },
      { n: '06', title: t('landing.features.06.title'), desc: t('landing.features.06.desc') },
      { n: '07', title: t('landing.features.07.title'), desc: t('landing.features.07.desc') },
    ],
    [t],
  )



  const FAQS = useMemo(
    () => [
      { q: t('landing.faq.q1'), a: t('landing.faq.a1') },
      { q: t('landing.faq.q2'), a: t('landing.faq.a2') },
      { q: t('landing.faq.q3'), a: t('landing.faq.a3') },
      { q: t('landing.faq.q4'), a: t('landing.faq.a4') },
      { q: t('landing.faq.q5'), a: t('landing.faq.a5') },
      { q: t('landing.faq.q6'), a: t('landing.faq.a6') },
    ],
    [t],
  )


  const heroTerminalLines = useMemo(
    () => [
      '› togence deploy ./my-qwen-7b',
      t('landing.hero.terminal.detect'),
      '  → vLLM + L4 x1 $0.42/h',
      t('landing.hero.terminal.hit'),
      '  → Ready my-qwen-7b.togence.ai',
      t('landing.hero.terminal.ready'),
    ],
    [t],
  )


  const handleTerminalCopy = async () => {
    try {
      await navigator.clipboard.writeText('https://my-qwen-7b.togence.ai')
      setTerminalCopied(true)
      window.setTimeout(() => setTerminalCopied(false), 2000)
    } catch {
      setTerminalCopied(false)
    }
  }


  return (
    <div className="min-h-screen overflow-x-hidden bg-enterprise-bg text-enterprise-text antialiased">
      <div className="mx-auto max-w-[1280px] border-x border-enterprise-border bg-enterprise-bg">
        {/* 公告栏 — 移动端只保留一句并整体截断，关闭按钮按惯例置于右侧 */}
        {!announcementClosed ? (
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-raised px-4 py-2 font-mono text-xs leading-5 text-enterprise-muted">
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden whitespace-nowrap">
              <span className="inline-flex shrink-0 items-center gap-1.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
                <span className="text-enterprise-text">{t('landing.newUserGift')}</span>
              </span>
              <span className="hidden text-enterprise-dim sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline">{t('landing.coldStart')}</span>
              <span className="hidden text-enterprise-dim md:inline" aria-hidden="true">·</span>
              <span className="hidden truncate md:inline">{t('landing.supportedModels')}</span>
            </div>
            <button
              type="button"
              onClick={closeAnnouncement}
              aria-label={t('landing.closeAnnouncement')}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-enterprise-subtle hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <header className="flex h-[55px] min-w-0 items-center justify-between gap-4 border-b border-enterprise-border bg-enterprise-bg px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-enterprise-border bg-enterprise-inverse font-mono text-xs font-bold leading-none text-enterprise-on-inverse">TG</span>
              <span className="hidden min-w-0 truncate font-mono text-xs tracking-wide text-enterprise-text sm:block">
                Togence <span className="text-enterprise-muted">{t('landing.brand.enterprise')}</span>
              </span>
            </Link>
          </div>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label={t('landing.nav.mainNav')}>
            <a href="#features" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.features')}</a>
            <a href="#pricing" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.pricing')}</a>
            <a href="#compare" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.compare')}</a>
            <a href="#faq" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.faq')}</a>
            <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.apiSpec')}</a>
            <LanguageSwitch compact className="hidden sm:inline-flex" />
            <ThemeToggle compact className="hidden sm:inline-flex" />
            {user ? (
              <Link to="/dashboard" className="inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-5 text-xs font-medium tracking-wide text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg">{t('landing.nav.console')}</Link>
            ) : (
              <>
                <Link to="/login" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('auth.login')}</Link>
                <Link to="/register" className="inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-5 text-xs font-medium tracking-wide text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg">{t('landing.nav.register')}</Link>
              </>
            )}
            <button
              type="button"
              aria-label={mobileNavOpen ? t('landing.nav.closeNav') : t('landing.nav.openNav')}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </nav>
        </header>
        {mobileNavOpen ? (
          <nav id="mobile-nav" aria-label={t('landing.nav.mobileNav')} className="border-b border-enterprise-border bg-enterprise-bg sm:hidden">
            <div className="flex flex-col py-1">
              <a href="#features" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.features')}</a>
              <a href="#pricing" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.pricing')}</a>
              <a href="#compare" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.compare')}</a>
              <a href="#faq" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.faq')}</a>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.apiSpec')}</a>
              {user ? null : (
                <Link to="/login" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('auth.login')}</Link>
              )}
            </div>
            <div className="flex items-center px-4 py-3 border-t border-enterprise-border">
              <LanguageSwitch />
              <ThemeToggle className="ml-2" />
            </div>
          </nav>
        ) : null}

        <section className="relative isolate grid items-center gap-8 border-b border-enterprise-border px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-6 lg:py-20">
          <StreamAmbience />
          <div className="min-w-0 max-w-[720px]">
            <div className="inline-flex items-center gap-1.5 rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs text-enterprise-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" /> {t('landing.hero.topBadge')}
            </div>
            <h1
              className="mt-6 bg-enterprise-bg font-semibold leading-[1.0] tracking-[-0.03em] text-enterprise-text landing-grid-reveal [overflow-wrap:anywhere]"
              style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif', fontSize: 'clamp(40px, 5.6vw, 76px)' }}
            >
              {t('landing.hero.title1')}
              <br />
              <span className="text-enterprise-indigo">{t('landing.hero.title2')}</span>
            </h1>
            <p className="mt-4 max-w-[60ch] bg-enterprise-bg text-sm leading-7 text-enterprise-muted" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
              {t('landing.hero.subtitle')}
            </p>


            <div className="mt-6 flex flex-wrap gap-3">
              <Link to={user ? '/dashboard' : '/register'} className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg">
                {t('landing.hero.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </Link>
              <button
                type="button"
                onClick={() => setDemoOpen(true)}
                className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text backdrop-blur hover:border-enterprise-border-strong hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
              >
                {t('landing.hero.watchDemo')}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs text-enterprise-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" /> {t('landing.hero.authBadges.0')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-muted" aria-hidden="true" /> {t('landing.hero.authBadges.1')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-muted" aria-hidden="true" /> {t('landing.hero.authBadges.2')}</span>
            </div>
          </div>

          <div className="min-w-0 lg:block">
            <div className="landing-keep-dark relative overflow-hidden border border-enterprise-border bg-enterprise-raised shadow-[0_0_90px_-24px_rgba(99,102,241,0.45)] landing-grid-reveal">
              <div className="relative flex h-8 items-center gap-1.5 border-b border-enterprise-border px-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#27ca3f]" aria-hidden="true" />
                <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs text-white/40" aria-hidden="true">
                  <span className={`h-1.5 w-1.5 rounded-full ${terminalReady ? 'bg-enterprise-success' : 'bg-enterprise-indigo landing-status-pulse'}`} />
                  {terminalReady ? 'live' : 'deploying'}
                </span>
              </div>
              <div className="relative p-4">
                <HeroTerminal lines={heroTerminalLines} onCopyEndpoint={handleTerminalCopy} onPhaseChange={setTerminalReady} />
              </div>
            </div>
            {terminalCopied ? (
              <p className="mt-2 font-mono text-xs text-enterprise-success landing-fade-in" role="status">{t('landing.hero.copied')}</p>
            ) : (
              <p className="mt-2 font-mono text-xs tracking-wide text-enterprise-muted" aria-hidden="true">{t('landing.hero.terminalHint')}</p>
            )}
            <div className="mt-3 grid grid-cols-3 gap-px border border-enterprise-border bg-enterprise-border">
              <div className="bg-enterprise-bg px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-enterprise-text">{t('landing.hero.metrics.deploy10x')}</div>
                <div className="font-mono text-xs text-enterprise-muted">{t('landing.hero.metrics.deployDesc')}</div>
              </div>
              <div className="bg-enterprise-bg px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-enterprise-text">{t('landing.hero.metrics.idleZero')}</div>
                <div className="font-mono text-xs text-enterprise-muted">{t('landing.hero.metrics.idleDesc')}</div>
              </div>
              <div className="bg-enterprise-bg px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-enterprise-text">{t('landing.hero.metrics.noFail')}</div>
                <div className="font-mono text-xs text-enterprise-muted">{t('landing.hero.metrics.withHint')}</div>
              </div>
            </div>
          </div>
        </section>



        <section id="features" aria-labelledby="features-title" className="relative isolate scroll-mt-16 border-b border-enterprise-border bg-enterprise-bg py-16 sm:py-24">
          <Starfield />
          <div className="landing-dots" aria-hidden="true" />
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.features.eyebrow'))}
              title={String(t('landing.features.title'))}
              subtitle={String(t('landing.features.subtitle'))}
              align="center"
              titleId="features-title"
            />
          </div>
          <div className="mt-10 grid gap-px border-y border-enterprise-border bg-enterprise-border md:grid-cols-2 landing-stagger">
            {FEATURES.map((f, idx) => {
              const isLastOdd = FEATURES.length % 2 === 1 && idx === FEATURES.length - 1
              return (
                <div
                  key={f.n}
                  className={`group min-w-0 bg-enterprise-bg p-6 transition-colors duration-150 hover:bg-enterprise-raised focus-within:bg-enterprise-raised sm:p-8 ${isLastOdd ? 'md:col-span-2' : ''}`}
                >
                <div className="font-mono text-xs tracking-wide text-enterprise-indigo">{f.n}</div>
                <h3
                  className={`mt-2 text-xl leading-tight tracking-tight group-hover:text-enterprise-text ${f.bold ? 'font-semibold text-enterprise-text' : 'font-normal text-enterprise-text'}`}
                  style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif', fontWeight: f.bold ? 600 : 400 }}
                >
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">{f.desc}</p>
              </div>
              );
            })}
          </div>
        </section>




        <section id="pricing" aria-labelledby="pricing-title" className="relative isolate scroll-mt-16 border-b border-enterprise-border bg-enterprise-bg py-16 sm:py-24">
          <Aurora />
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.pricing.pricingTitle'))}
              title={String(t('landing.pricing.title'))}
              subtitle={String(t('landing.pricing.subtitle'))}
              align="center"
              titleId="pricing-title"
            />
          </div>
          <div className="mt-10 grid gap-px border-y border-enterprise-border bg-enterprise-border lg:grid-cols-[400px_1fr]">
          <div className="landing-keep-dark min-w-0 bg-enterprise-strong p-6 text-white sm:p-8">
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>{t('landing.pricing.priceTba')}</span>
            </div>
            <p className="mt-2 font-mono text-xs leading-5 text-white/80">{t('landing.pricing.proDesc')}</p>
            <Link to={user ? '/dashboard' : '/register'} className="mt-6 inline-flex h-9 min-h-[44px] sm:min-h-0 w-full items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-inverse">
              {t('landing.pricing.subscribePro')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </Link>
            <div className="mt-4 flex flex-wrap gap-1.5 font-mono text-xs">
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">Llama3.1</span>
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">Qwen2.5</span>
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">DeepSeek-V3</span>
            </div>
          </div>
          <div className="flex min-w-0 flex-col justify-center gap-6 bg-enterprise-bg p-6 sm:p-8 lg:p-10">
            {/* 按量单价表 — 右列原来只有一行币种注释，1440px 下是一整片空黑；把 locale 里已有但未渲染的单价数字落上来 */}
            <div className="grid gap-px border border-enterprise-border bg-enterprise-border sm:grid-cols-3">
              {([
                ['inference', 'inferencePrice', 'inferencePeriod'],
                ['training', 'trainingPrice', 'trainingPeriod'],
                ['storage', 'storagePrice', 'storagePeriod'],
              ] as const).map(([label, price, period]) => (
                <div key={label} className="bg-enterprise-bg p-4">
                  <p className="font-mono text-xs text-enterprise-subtle">{t(`landing.pricing.${label}`)}</p>
                  <p className="mt-1 font-serif text-lg font-semibold tracking-tight text-enterprise-text">
                    {t(`landing.pricing.${price}`)}
                    <span className="ml-1 font-mono text-xs font-normal text-enterprise-muted">{t(`landing.pricing.${period}`)}</span>
                  </p>
                </div>
              ))}
            </div>
            <ul className="space-y-2">
              {(['idleZero', 'orgScoped'] as const).map((k) => (
                <li key={k} className="flex items-center gap-2 font-mono text-xs leading-5 text-enterprise-text">
                  <span className="h-1.5 w-1.5 shrink-0 bg-enterprise-indigo" aria-hidden="true" />
                  {t(`landing.pricing.${k}`)}
                </li>
              ))}
            </ul>
            {/* 币种口径说明 — 营销展示美元、平台结算人民币，明示避免混用歧义 */}
            <p className="border-t border-enterprise-border pt-4 text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.currencyNote')}</p>
          </div>
          </div>
        </section>

        <section id="compare" aria-labelledby="compare-title" className="relative isolate scroll-mt-16 border-b border-enterprise-border bg-enterprise-bg py-16 sm:py-24">
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.compare.eyebrow'))}
              title={String(t('landing.compare.title'))}
              subtitle={String(t('landing.compare.subtitle'))}
              align="center"
              titleId="compare-title"
            />
          </div>
          <div className="mt-10 divide-y divide-enterprise-border border-y border-enterprise-border bg-enterprise-bg">
            {(['1', '2', '3'] as const).map((n) => (
              <div key={n} className="grid gap-4 p-6 sm:p-8 md:grid-cols-2 md:gap-0 md:p-0">
                <div className="md:p-8">
                  <div className="font-mono text-xs tracking-wide text-enterprise-subtle"><span className="mr-1.5 inline-block h-1.5 w-1.5 bg-enterprise-danger" aria-hidden="true" />{t('landing.compare.beforeLabel')}</div>
                  <p className="mt-1 text-xs leading-5 text-enterprise-muted">{t(`landing.compare.r${n}b`)}</p>
                </div>
                <div className="border-t border-enterprise-border pt-4 md:border-l-2 md:border-t-0 md:border-enterprise-indigo md:p-8 md:pt-8">
                  <div className="flex items-center gap-1.5 font-mono text-xs tracking-wide text-enterprise-text"><span className="h-1.5 w-1.5 bg-enterprise-indigo" aria-hidden="true" />{t('landing.compare.nowLabel')}</div>
                  <p className="mt-1 text-xs leading-5 text-enterprise-text">{t(`landing.compare.r${n}a`)}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="faq" className="relative isolate scroll-mt-16 border-b border-enterprise-border bg-enterprise-bg py-16 sm:py-24" aria-labelledby="faq-title">
          <div className="landing-dots" aria-hidden="true" />
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.faq.eyebrow'))}
              title={String(t('landing.faq.title'))}
              subtitle={String(t('landing.faq.subtitle'))}
              align="center"
              titleId="faq-title"
            />
          </div>
          <div className="mt-10 divide-y divide-enterprise-border border-y border-enterprise-border bg-enterprise-bg">
            {FAQS.map((f, i) => {
              const open = openFaq === i
              return (
                <div key={f.q}>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`faq-${i}`}
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="mx-auto flex w-full max-w-[800px] items-center justify-between gap-4 px-4 py-4 text-left sm:px-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset"
                  >
                    <span className="text-sm font-medium leading-6 text-enterprise-text">{f.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-enterprise-subtle transition-transform duration-150 ${open ? 'rotate-180 text-enterprise-text' : ''}`} />
                  </button>
                  <div id={`faq-${i}`} hidden={!open} className={open ? 'landing-fade-in mx-auto max-w-[800px] px-4 pb-4 text-xs leading-6 text-enterprise-muted sm:px-6' : 'hidden'}>
                    {f.a}
                  </div>
                </div>
              )
            })}
          </div>
        </section>


        <section aria-labelledby="cta-title" className="relative isolate border-b border-enterprise-border bg-enterprise-bg px-4 py-16 sm:px-6 sm:py-24">
          <div className="landing-spotlight" aria-hidden="true" />
          <TickerTape items={tickerItems} />
          <div className="mx-auto max-w-[760px] text-center">
            <SectionHeader
              eyebrow={String(t('landing.cta.hosted'))}
              title={String(t('landing.cta.title'))}
              subtitle={String(t('landing.cta.subtitle'))}
              align="center"
              tone="accent"
              titleId="cta-title"
              titleClassName="mx-auto mt-2 max-w-[22ch] text-balance text-3xl font-semibold leading-none tracking-tight text-enterprise-text sm:text-4xl"
            />
            <div className="mx-auto mt-10 flex max-w-[560px] items-center gap-2 border border-enterprise-border bg-enterprise-surface p-2 text-left">
              <span className="hidden shrink-0 font-mono text-xs text-enterprise-subtle sm:inline"> $ </span>
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-xs leading-5 text-enterprise-text">npx togence deploy ./my-model --gpu auto</code>
              <Link to={user ? '/dashboard' : '/register'} className="hidden shrink-0 items-center justify-center rounded-full bg-enterprise-indigo px-5 py-1.5 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.cta.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span></Link>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <Link to={user ? '/dashboard' : '/register'} className="inline-flex h-10 items-center justify-center rounded-full bg-enterprise-indigo px-8 text-sm font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:hidden">{t('landing.cta.startUsing')} →</Link>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-6 text-xs font-medium text-enterprise-text hover:border-enterprise-dim focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.cta.viewSpec')}</a>
              <span className="font-mono text-xs text-enterprise-subtle">{t('landing.cta.giftNote')}</span>
            </div>
          </div>
        </section>


        <footer className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-enterprise-raised px-4 py-3 font-mono text-xs leading-5 text-enterprise-subtle sm:px-6">
          <span>{t('landing.footer.copy')}</span>
          <nav aria-label={t('landing.nav.mainNav')} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <a href="#features" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.features')}</a>
            <a href="#pricing" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.pricing')}</a>
            <a href="#compare" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.compare')}</a>
            <a href="#faq" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.faq')}</a>
            <a href="/openapi.yaml" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.apiSpec')}</a>
            <Link to="/dashboard" className="shrink-0 text-enterprise-muted underline decoration-enterprise-dim underline-offset-2 hover:text-enterprise-text hover:decoration-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.goDashboard')}</Link>
            <Link to="/terms" className="shrink-0 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.terms')}</Link>
            <Link to="/privacy" className="shrink-0 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.privacy')}</Link>
            <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className="shrink-0 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.icp')}</a>
            <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className="shrink-0 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.gongan')}</a>
          </nav>
        </footer>
      </div>
      <DemoVideoModal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        lang={(i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'}
      />
    </div>
  )
}
