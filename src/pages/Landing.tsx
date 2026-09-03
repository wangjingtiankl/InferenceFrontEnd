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
} from 'lucide-react'
import { useAuth } from '@/stores/auth'
import { LanguageSwitch } from '@/components/LanguageSwitch'

type Feature = { n: string; title: string; desc: string; mono: string; bold?: boolean }

const SSE_LINES = [
  '→ curl /v1/chat/completions  -H "Authorization: Bearer sk-..."',
  'data: {"choices":[{"delta":{"content":"Hello"}}]}',
  'data: [DONE]',
] as const

function HeroTerminal({ lines, onCopyEndpoint }: { lines: string[]; onCopyEndpoint?: () => void }) {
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
        className="min-h-[132px] font-mono text-xs leading-5"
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
          let cls = 'whitespace-pre text-[#FAFAFA]/90'
          if (isCmd) cls = 'whitespace-pre text-[#FAFAFA]'
          else if (isHit) cls = 'whitespace-pre text-[#A5B4FC]'
          else if (isReady) cls = 'whitespace-pre text-[#86EFAC]'
          else if (isSuccess) cls = 'whitespace-pre text-[#22c55e]'
          else if (line.includes('●')) cls = 'whitespace-pre text-[#FAFAFA]/85'
          if (i < visibleCount) return <div key={i} className={cls}>{line}</div>
          if (i === visibleCount) {
            const partial = line.slice(0, charCount)
            const showCursor = !phaseDone && sseVisible === 0
            return (
              <div key={i} className={cls}>
                {partial}
                {showCursor ? (
                  <span
                    className="ml-0.5 inline-block h-3 w-1.5 translate-y-px bg-[#6366F1] motion-reduce:animate-none"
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
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 flex-1 truncate text-white/50" title="api.infertrain.ai/v1/chat/completions">{SSE_LINES[0]}</span>
          {onCopyEndpoint ? (
            <button
              type="button"
              onClick={onCopyEndpoint}
              className="hidden shrink-0 whitespace-nowrap border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-white/70 hover:border-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex"
            >
              {String(t('landing.hero.terminal.controls.copyEndpoint'))}
            </button>
          ) : null}
        </div>
        <div className="mt-1 space-y-0.5">
          {[SSE_LINES[1], SSE_LINES[2]].map((l, idx) => (
            <div
              key={l}
              className={`transition-all duration-500 ${idx < sseVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1' } ${idx === 0 ? 'text-[#FAFAFA]' : 'text-white/60'}`}
              style={{ transitionDelay: `${idx * 120}ms` }}
            >
              {l}
            </div>
          ))}
          {sseVisible === 0 && !prefersReduced.current ? <div className="h-5" aria-hidden="true" /> : null}
        </div>
        <div className={`landing-data-bar mt-3 h-px bg-white/10 ${phaseDone && sseVisible >= 2 ? 'opacity-100' : 'opacity-40'}`} aria-hidden="true">
          <span className={`block h-px w-1/3 bg-[#6366F1] transition-all duration-700 ${sseVisible >= 2 ? 'opacity-100' : 'opacity-0 translate-x-0'}`} style={{ transform: sseVisible >= 2 ? 'translateX(200%)' : 'translateX(-100%)', transition: sseVisible >= 2 ? 'transform 1.2s ease-out' : undefined }} />
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          aria-label={paused ? String(t('landing.hero.terminal.controls.play')) : String(t('landing.hero.terminal.controls.pause'))}
          className="inline-flex h-7 items-center gap-1 border border-white/10 bg-white/[0.06] px-2.5 font-mono text-xs text-white/80 hover:border-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          <span className="hidden sm:inline">{paused ? String(t('landing.hero.terminal.controls.play')) : String(t('landing.hero.terminal.controls.pause'))}</span>
        </button>
        <button
          type="button"
          onClick={handleReplay}
          aria-label={String(t('landing.hero.terminal.controls.replay'))}
          className="inline-flex h-7 items-center gap-1 border border-white/10 bg-white/[0.06] px-2.5 font-mono text-xs text-white/80 hover:border-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
        >
          <RotateCcw className="h-3 w-3" />
          <span className="hidden sm:inline">{String(t('landing.hero.terminal.controls.replay'))}</span>
        </button>
        <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs text-white/40" aria-hidden="true">
          <span className={`h-1.5 w-1.5 rounded-full ${phaseDone ? 'bg-[#22c55e] shadow-[0_0_6px_rgba(34,197,94,0.6)]' : 'bg-[#6366F1] landing-status-pulse'}`} />
          {phaseDone && sseVisible >= 2 ? 'streaming' : paused ? 'paused' : 'deploying'}
        </span>
      </div>
    </div>
  )
}

function RhythmBand({ children }: { children?: React.ReactNode }) {
  return (
    <div className="landing-rhythm" aria-hidden="true">
      {children ? (
        <span className="landing-rhythm--inner">{children}</span>
      ) : (
        <span className="landing-rhythm--inner"><i>//</i> — · — · —</span>
      )}
    </div>
  )
}

// 二层章节头统一式：eyebrow(mono 小灰) + 大标题(Geist) + subtitle(mono)
// CTA 用 align="center" + tone="accent" 居中变体，其余左对齐 muted。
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
  return (
    <div className={centered ? 'mx-auto max-w-[56ch] text-center' : 'max-w-[80ch]'}>
      <div
        className={`font-mono text-xs tracking-wide ${tone === 'accent' ? 'text-[#6366F1]' : 'text-[#71717a]'}`}
        aria-hidden="true"
      >
        {eyebrow}
      </div>
      <h2
        id={titleId}
        className={`mt-2 font-medium leading-tight tracking-tight text-[#FAFAFA] ${titleClassName ?? (centered ? 'text-balance text-3xl sm:text-4xl' : 'text-2xl')}`}
        style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif' }}
      >
        {title}
      </h2>
      {subtitle ? (
        <p
          className={`mt-2 font-mono text-xs leading-6 ${centered ? 'mx-auto max-w-[56ch] text-[#A1A1AA]' : 'text-[#71717a]'}`}
        >
          {subtitle}
        </p>
      ) : null}
    </div>
  )
}

export function Landing() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const [terminalCopied, setTerminalCopied] = useState(false)
  const [testimonialIdx, setTestimonialIdx] = useState(0)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [activeProcess, setActiveProcess] = useState(0)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  const [announcementClosed, setAnnouncementClosed] = useState(() => {
    try {
      return typeof window !== 'undefined' ? window.sessionStorage.getItem('landing_announcement_closed') === 'true' : false
    } catch {
      return false
    }
  })
  const processTabsRef = useRef<HTMLDivElement>(null)

  const closeAnnouncement = () => {
    setAnnouncementClosed(true)
    try {
      window.sessionStorage.setItem('landing_announcement_closed', 'true')
    } catch {
      // ignore
    }
  }

  const FEATURES: Feature[] = useMemo(
    () => [
      { n: '01', title: t('landing.features.01.title'), desc: t('landing.features.01.desc'), mono: t('landing.features.01.mono') },
      { n: '02', title: t('landing.features.02.title'), desc: t('landing.features.02.desc'), mono: t('landing.features.02.mono') },
      { n: '03', title: t('landing.features.03.title'), desc: t('landing.features.03.desc'), mono: t('landing.features.03.mono'), bold: true },
      { n: '04', title: t('landing.features.04.title'), desc: t('landing.features.04.desc'), mono: t('landing.features.04.mono') },
      { n: '05', title: t('landing.features.05.title'), desc: t('landing.features.05.desc'), mono: t('landing.features.05.mono') },
      { n: '06', title: t('landing.features.06.title'), desc: t('landing.features.06.desc'), mono: t('landing.features.06.mono') },
      { n: '07', title: t('landing.features.07.title'), desc: t('landing.features.07.desc'), mono: t('landing.features.07.mono') },
    ],
    [t],
  )

  const PROCESS_STEPS = useMemo(
    () =>
      [
        {
          id: 'p1',
          n: '01',
          label: t('landing.process.01.label'),
          title: t('landing.process.01.title'),
          before: [t('landing.process.01.before.0'), t('landing.process.01.before.1'), t('landing.process.01.before.2')],
          after: [t('landing.process.01.after.0'), t('landing.process.01.after.1'), t('landing.process.01.after.2')],
          saving: t('landing.process.01.saving'),
          mono: '// push · sha256 · v1',
        },
        {
          id: 'p2',
          n: '02',
          label: t('landing.process.02.label'),
          title: t('landing.process.02.title'),
          before: [t('landing.process.02.before.0'), t('landing.process.02.before.1'), t('landing.process.02.before.2')],
          after: [t('landing.process.02.after.0'), t('landing.process.02.after.1'), t('landing.process.02.after.2')],
          saving: t('landing.process.02.saving'),
          mono: '// detect · 14 families · 422',
        },
        {
          id: 'p3',
          n: '03',
          label: t('landing.process.03.label'),
          title: t('landing.process.03.title'),
          before: [t('landing.process.03.before.0'), t('landing.process.03.before.1'), t('landing.process.03.before.2')],
          after: [t('landing.process.03.after.0'), t('landing.process.03.after.1'), t('landing.process.03.after.2')],
          saving: t('landing.process.03.saving'),
          mono: '// sizing · 1.1s cache',
        },
        {
          id: 'p4',
          n: '04',
          label: t('landing.process.04.label'),
          title: t('landing.process.04.title'),
          before: [t('landing.process.04.before.0'), t('landing.process.04.before.1'), t('landing.process.04.before.2')],
          after: [t('landing.process.04.after.0'), t('landing.process.04.after.1'), t('landing.process.04.after.2')],
          saving: t('landing.process.04.saving'),
          mono: '// openai · sse · retry',
        },
        {
          id: 'p5',
          n: '05',
          label: t('landing.process.05.label'),
          title: t('landing.process.05.title'),
          before: [t('landing.process.05.before.0'), t('landing.process.05.before.1'), t('landing.process.05.before.2')],
          after: [t('landing.process.05.after.0'), t('landing.process.05.after.1'), t('landing.process.05.after.2')],
          saving: t('landing.process.05.saving'),
          mono: '// training · auto v2',
        },
      ] as const,
    [t],
  )

  const TESTIMONIALS = useMemo(
    () => [
      { name: t('landing.testimonials.items.0.name'), text: t('landing.testimonials.items.0.text'), metric: t('landing.testimonials.items.0.metric') },
      { name: t('landing.testimonials.items.1.name'), text: t('landing.testimonials.items.1.text'), metric: t('landing.testimonials.items.1.metric') },
      { name: t('landing.testimonials.items.2.name'), text: t('landing.testimonials.items.2.text'), metric: t('landing.testimonials.items.2.metric') },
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

  const CHANGELOG = useMemo(
    () => [
      { ver: 'v1.38.0', date: '2026-08-20', tag: 'FEAT', items: [t('landing.changelog.v138'), t('landing.changelog.v138b'), t('landing.changelog.v138c')] },
      { ver: 'v1.37.2', date: '2026-08-12', tag: 'FIX', items: [t('landing.changelog.v137a'), t('landing.changelog.v137b')] },
      { ver: 'v1.36.0', date: '2026-08-01', tag: 'FEAT', items: [t('landing.changelog.v136a'), t('landing.changelog.v136b')] },
    ],
    [t],
  )

  const heroTerminalLines = useMemo(
    () => [
      '› infertrain deploy ./my-qwen-7b',
      t('landing.hero.terminal.detect'),
      '  → vLLM + L4 x1 $0.42/h',
      t('landing.hero.terminal.hit'),
      '  → Ready https://my-qwen-7b.infertrain.ai',
      t('landing.hero.terminal.ready'),
    ],
    [t],
  )

  useEffect(() => {
    if (paused) return
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (m.matches) return
    const id = window.setInterval(() => {
      setActiveProcess((v) => (v + 1) % PROCESS_STEPS.length)
    }, 5000)
    return () => window.clearInterval(id)
  }, [paused, PROCESS_STEPS.length])

  const handleTerminalCopy = async () => {
    try {
      await navigator.clipboard.writeText('https://my-qwen-7b.infertrain.ai')
      setTerminalCopied(true)
      window.setTimeout(() => setTerminalCopied(false), 2000)
    } catch {
      setTerminalCopied(false)
    }
  }

  const curProcess = PROCESS_STEPS[activeProcess]!

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#000] text-[#FAFAFA] antialiased">
      <div className="mx-auto max-w-[1280px] border-x border-[#222225] bg-[#000]">
        {/* 公告栏 — 移动端只保留一句并整体截断，关闭按钮按惯例置于右侧 */}
        {!announcementClosed ? (
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-[#222225] bg-[#0a0a0a] px-4 py-2 font-mono text-xs leading-5 text-[#A1A1AA]">
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden whitespace-nowrap">
              <span className="inline-flex shrink-0 items-center gap-1.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#6366F1] landing-status-pulse" aria-hidden="true" />
                <span className="text-[#FAFAFA]">{t('landing.newUserGift')}</span>
              </span>
              <span className="hidden text-[#3f3f46] sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline">{t('landing.coldStart')}</span>
              <span className="hidden text-[#3f3f46] md:inline" aria-hidden="true">·</span>
              <span className="hidden truncate md:inline">{t('landing.supportedModels')}</span>
            </div>
            <button
              type="button"
              onClick={closeAnnouncement}
              aria-label={t('landing.closeAnnouncement')}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[#71717a] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        <header className="flex h-[55px] min-w-0 items-center justify-between gap-4 border-b border-[#222225] bg-[#000] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-[#222225] bg-[#FAFAFA] font-mono text-xs font-bold leading-none text-[#000]">IA</span>
              <span className="hidden min-w-0 truncate font-mono text-xs tracking-wide text-[#FAFAFA] sm:block">
                InferenceAndTrain <span className="text-[#A1A1AA]">{t('landing.brand.enterprise')}</span>
              </span>
            </Link>
            <LanguageSwitch className="hidden sm:inline-flex sm:ml-2" />
          </div>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label={t('landing.nav.mainNav')}>
            <a href="#features" className="hidden px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">{t('landing.nav.features')}</a>
            <a href="#pricing" className="hidden px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">{t('landing.nav.pricing')}</a>
            <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="hidden px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">{t('landing.nav.apiSpec')}</a>
            <Link to={user ? '/dashboard' : '/login'} className="hidden px-2 py-1 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">{t('landing.nav.console')}</Link>
            <Link to="/register" className="inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-[#FAFAFA] px-5 font-mono text-xs font-medium tracking-wide text-[#000] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]">{t('landing.nav.register')}</Link>
            <button
              type="button"
              aria-label={mobileNavOpen ? t('landing.nav.closeNav') : t('landing.nav.openNav')}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-nav"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-[#222225] bg-[#000] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </nav>
        </header>
        {mobileNavOpen ? (
          <nav id="mobile-nav" aria-label={t('landing.nav.mobileNav')} className="border-b border-[#222225] bg-[#000] sm:hidden">
            <div className="flex flex-col py-1">
              <a href="#features" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset">{t('landing.nav.features')}</a>
              <a href="#pricing" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset">{t('landing.nav.pricing')}</a>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset">{t('landing.nav.apiSpec')}</a>
              <Link to={user ? '/dashboard' : '/login'} onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset">{t('landing.nav.console')}</Link>
            </div>
            <div className="flex items-center px-4 py-3 border-t border-[#222225]">
              <LanguageSwitch />
            </div>
          </nav>
        ) : null}

        <section className="grid gap-8 border-b border-[#222225] px-4 py-10 sm:px-6 lg:grid-cols-[1.15fr_420px] lg:py-16">
          <div className="min-w-0 max-w-[720px]">
            <div className="inline-flex items-center gap-1.5 border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs text-[#A1A1AA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1]" aria-hidden="true" /> {t('landing.hero.topBadge')}
            </div>
            <h1
              className="mt-6 font-semibold leading-[1.02] tracking-[-0.02em] text-[#FAFAFA] landing-grid-reveal [overflow-wrap:anywhere]"
              style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif', fontSize: 'clamp(32px, 5vw, 60px)' }}
            >
              {t('landing.hero.title1')}
              <br />
              <span className="text-[#6366F1]">{t('landing.hero.title2')}</span>
            </h1>
            <p className="mt-4 max-w-[60ch] text-sm leading-7 text-[#A1A1AA]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
              {t('landing.hero.subtitle')}
            </p>
            <p className="mt-2 font-mono text-xs leading-5 text-[#71717a]" aria-hidden="true">{t('landing.hero.workflowComment')}</p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs leading-none text-[#D4D4D8]">{t('landing.hero.badges.0')}</span>
              <span className="inline-flex items-center border border-[#222225] bg-[#111113] px-2.5 py-1 font-mono text-xs leading-none text-[#D4D4D8]">{t('landing.hero.badges.1')}</span>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/register" className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-full bg-[#4338CA] px-6 font-mono text-sm font-medium text-white hover:bg-[#4338CA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-offset-2 focus-visible:ring-offset-[#000]">
                {t('landing.hero.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </Link>
              <a href="#tabs" className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-full border border-white/15 bg-white/[0.06] px-5 font-mono text-sm font-medium text-[#FAFAFA] backdrop-blur hover:border-white/25 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">
                {t('landing.hero.watchDemo')}
              </a>
            </div>

            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#6366F1]" aria-hidden="true" /> {t('landing.hero.authBadges.0')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" aria-hidden="true" /> {t('landing.hero.authBadges.1')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-[#A1A1AA]" aria-hidden="true" /> {t('landing.hero.authBadges.2')}</span>
            </div>
          </div>

          <div className="min-w-0 lg:block">
            <div className="relative overflow-hidden border border-[#222225] bg-[#11112b] landing-grid-reveal">
              <div className="pointer-events-none absolute inset-0 opacity-[0.24]" aria-hidden="true">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(99,102,241,0.18)_1px,transparent_0)] [background-size:14px_14px]" />
                <div className="absolute bottom-3 right-3 grid grid-cols-8 gap-1.5 opacity-60">
                  {Array.from({ length: 24 }).map((_, i) => (
                    <span
                      key={i}
                      className="h-1.5 w-1.5 bg-[#6366F1]/30"
                      style={{ opacity: 0.3 + (i % 4) * 0.15 }}
                    />
                  ))}
                </div>
              </div>
              <div className="relative flex h-8 items-center gap-1.5 border-b border-[#222225] bg-white/[0.04] px-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#27ca3f]" aria-hidden="true" />
                <span className="ml-2 font-mono text-xs tracking-wide text-white/60">~/project · terminal</span>
                <span className="ml-auto hidden items-center gap-1.5 font-mono text-xs text-white/35 sm:inline-flex" aria-hidden="true">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] landing-status-pulse" /> live
                </span>
              </div>
              <div className="relative p-4">
                <HeroTerminal lines={heroTerminalLines} onCopyEndpoint={handleTerminalCopy} />
              </div>
            </div>
            {terminalCopied ? (
              <p className="mt-2 font-mono text-xs text-[#22c55e] landing-fade-in" role="status">{t('landing.hero.copied')}</p>
            ) : (
              <p className="mt-2 font-mono text-xs tracking-wide text-[#A1A1AA]" aria-hidden="true">{t('landing.hero.terminalHint')}</p>
            )}
            <div className="mt-3 grid grid-cols-3 gap-px border border-[#222225] bg-[#222225]">
              <div className="bg-[#000] px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-[#FAFAFA]">{t('landing.hero.metrics.deploy10x')}</div>
                <div className="font-mono text-xs text-[#A1A1AA]">{t('landing.hero.metrics.deployDesc')}</div>
              </div>
              <div className="bg-[#0a0a0a] px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-[#FAFAFA]">{t('landing.hero.metrics.idleZero')}</div>
                <div className="font-mono text-xs text-[#A1A1AA]">{t('landing.hero.metrics.idleDesc')}</div>
              </div>
              <div className="bg-[#000] px-2 py-2 text-center">
                <div className="font-mono text-xs font-medium tracking-wide text-[#22c55e]">{t('landing.hero.metrics.noFail')}</div>
                <div className="font-mono text-xs text-[#A1A1AA]">{t('landing.hero.metrics.withHint')}</div>
              </div>
            </div>
          </div>
        </section>

        <RhythmBand>{t('landing.rhythm.01')}</RhythmBand>

        <section className="border-b border-[#222225] bg-[#000] px-4 py-4 sm:px-6" aria-label={t('landing.ecosystem')}>
          <div className="hidden sm:flex items-center justify-between gap-6 font-mono text-xs tracking-wide text-[#A1A1AA]">
            <span>vLLM</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>TGI</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>RunPod</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>Aliyun PAI</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>S3</span><span className="text-[#52525b]" aria-hidden="true">·</span>
            <span>HuggingFace</span>
            <span className="ml-auto hidden items-center gap-2 text-[#6366F1] sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-[#6366F1] landing-status-pulse" aria-hidden="true" /> {t('landing.gpuNote')}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-xs tracking-wide text-[#A1A1AA] sm:hidden">
            <span>vLLM</span><span className="text-[#52525b]">·</span><span>TGI</span><span className="text-[#52525b]">·</span><span>RunPod</span><span className="text-[#52525b]">·</span><span>Aliyun PAI</span><span className="text-[#52525b]">·</span><span>S3</span><span className="text-[#52525b]">·</span><span>HuggingFace</span>
          </div>
        </section>

        <section id="features" className="border-b border-[#222225]">
          <div className="grid gap-px bg-[#222225] md:grid-cols-2 landing-stagger">
            {FEATURES.map((f, idx) => {
              const isLastOdd = FEATURES.length % 2 === 1 && idx === FEATURES.length - 1
              return (
                <div
                  key={f.n}
                  className={`group min-w-0 p-6 transition-colors duration-150 hover:bg-[#0a0a0a] focus-within:bg-[#0a0a0a] ${isLastOdd ? 'bg-[#0a0a0a] md:col-span-2 border-t border-[#222225]/50' : 'bg-[#000]'}`}
                >
                <div className="font-mono text-xs tracking-wide text-[#6366F1]">// {f.n}</div>
                <h3
                  className={`mt-2 text-xl leading-tight tracking-tight group-hover:text-white ${f.bold ? 'font-semibold text-[#FAFAFA]' : 'font-normal text-[#FAFAFA]'}`}
                  style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif', fontWeight: f.bold ? 600 : 400 }}
                >
                  {f.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#A1A1AA]">{f.desc}</p>
                <p className="mt-2 font-mono text-xs leading-5 text-[#71717a]" aria-hidden="true">{f.mono}</p>
              </div>
              );
            })}
          </div>
        </section>

        <RhythmBand>{t('landing.rhythm.02')}</RhythmBand>

        <section id="tabs" className="border-b border-[#222225] bg-[#000]">
          <div className="flex min-w-0 items-center gap-2 border-b border-[#222225] bg-[#0a0a0a] px-2 py-2 sm:px-4">
            <span className="hidden font-mono text-xs tracking-wide text-[#71717a] sm:inline">~/project</span>
            <span className="hidden font-mono text-xs tracking-wide text-[#3f3f46] sm:inline">·</span>
            <span className="hidden font-mono text-xs tracking-wide text-[#A1A1AA] sm:inline">{t('landing.comparison.title')}</span>
            <span className="font-mono text-xs tracking-wide text-[#71717a] sm:hidden">{t('landing.comparison.mobileSubtitle')}</span>
          </div>
          <div
            ref={processTabsRef}
            role="tablist"
            aria-label={t('landing.comparison.ariaLabel')}
            className="flex items-center gap-1 overflow-x-auto border-b border-[#222225] bg-[#0a0a0a] px-3 py-2"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            {PROCESS_STEPS.map((s, i) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={i === activeProcess}
                aria-controls={`process-panel-${s.id}`}
                id={`process-tab-${s.id}`}
                tabIndex={i === activeProcess ? 0 : -1}
                onClick={() => {
                  setActiveProcess(i)
                  setPaused(true)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') {
                    e.preventDefault()
                    setActiveProcess((v) => (v + 1) % PROCESS_STEPS.length)
                  }
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault()
                    setActiveProcess((v) => (v - 1 + PROCESS_STEPS.length) % PROCESS_STEPS.length)
                  }
                }}
                className={`shrink-0 whitespace-nowrap border px-3 py-1.5 font-mono text-xs tracking-wide focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${i === activeProcess ? 'border-[#6366F1] bg-[#6366F1] text-white' : 'border-[#222225] bg-[#000] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA]'}`}
              >
                {s.label}
              </button>
            ))}
            <span className="ml-auto hidden items-center gap-1 font-mono text-xs tracking-wide text-[#71717a] sm:inline-flex" aria-hidden="true">
              {t('landing.comparison.clickToSwitch')}
            </span>
            <span className="hidden items-center gap-1.5 font-mono text-xs text-[#71717a] sm:inline-flex">
              {String(activeProcess + 1).padStart(2, '0')} / 05
            </span>
          </div>
          <div className="relative bg-[#000]">
            <div
              key={curProcess.id}
              id={`process-panel-${curProcess.id}`}
              role="tabpanel"
              aria-labelledby={`process-tab-${curProcess.id}`}
              className="landing-fade-in grid gap-px bg-[#222225] md:grid-cols-[1fr_1fr]"
            >
              <div className="relative overflow-hidden bg-[#4338CA] p-6 sm:p-8 shadow-[0_0_40px_rgba(99,102,241,0.25)]">
                <span className="pointer-events-none absolute -right-1 top-1 text-[88px] font-bold leading-none text-white/[0.09] select-none" aria-hidden="true">
                  {curProcess.n}
                </span>
                <div className="relative flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white">
                    {curProcess.id === 'p1' ? <Database className="h-4 w-4" /> : curProcess.id === 'p2' ? <Search className="h-4 w-4" /> : curProcess.id === 'p3' ? <Rocket className="h-4 w-4" /> : curProcess.id === 'p4' ? <Activity className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
                  </span>
                  <div>
                    <div className="font-mono text-xs tracking-wide text-white/70" aria-hidden="true">{t('landing.comparison.now')}</div>
                    <h3 className="text-xl font-semibold leading-tight text-white" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
                      {curProcess.title}
                    </h3>
                  </div>
                </div>
                <ul className="relative mt-6 space-y-2.5 font-mono text-xs leading-6 text-white/90">
                  {curProcess.after.map((a) => (
                    <li key={a} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#22c55e]" aria-hidden="true" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
                <div className="relative mt-6 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-4 py-1.5 font-mono text-sm font-bold text-white shadow-lg">
                  <span className="h-2 w-2 rounded-full bg-[#22c55e] landing-status-pulse shadow-[0_0_8px_rgba(34,197,94,0.8)]" aria-hidden="true" />
                  {curProcess.saving}
                </div>
              </div>
              <div className="relative overflow-hidden bg-[#0a0a0a] p-6 sm:p-8">
                <span className="pointer-events-none absolute -right-1 top-1 text-[88px] font-bold leading-none text-white/[0.025] select-none" aria-hidden="true">
                  {curProcess.n}
                </span>
                <div className="relative flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#1a1a1d] text-[#52525b] border border-[#222225]">
                    {curProcess.id === 'p1' ? <Database className="h-4 w-4" /> : curProcess.id === 'p2' ? <Search className="h-4 w-4" /> : curProcess.id === 'p3' ? <Rocket className="h-4 w-4" /> : curProcess.id === 'p4' ? <Activity className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
                  </span>
                  <div>
                    <div className="font-mono text-xs tracking-wide text-[#52525b]" aria-hidden="true">{t('landing.comparison.before')}</div>
                    <h3 className="text-sm font-medium leading-tight text-[#5a5a5e]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
                      {t('landing.comparison.without')}
                    </h3>
                  </div>
                </div>
                <ul className="relative mt-6 space-y-2.5 font-mono text-xs leading-6 text-[#52525b]">
                  {curProcess.before.map((b) => (
                    <li key={b} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#3f3f46]" aria-hidden="true" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
                <div className="relative mt-6 inline-flex items-center gap-1.5 font-mono text-xs font-medium text-[#52525b]">{t('landing.comparison.manual')}</div>
              </div>
            </div>
            <div className="flex gap-1.5 border-t border-[#222225] bg-[#000] px-4 py-3">
              {PROCESS_STEPS.map((_, i) => (
                <span key={i} aria-hidden="true" className={`h-1 flex-1 transition-colors duration-150 ${i === activeProcess ? 'bg-[#6366F1]' : i < activeProcess ? 'bg-[#222225]' : 'bg-[#222225]/60'}`} />
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-[#222225] bg-[#0a0a0a] px-3 py-2">
              <button
                type="button"
                onClick={() => {
                  setActiveProcess((v) => (v - 1 + PROCESS_STEPS.length) % PROCESS_STEPS.length)
                  setPaused(true)
                }}
                className="inline-flex items-center gap-1 border border-[#222225] bg-[#000] px-3 py-1.5 font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> {t('landing.comparison.prev')}
              </button>
              <span className="font-mono text-xs text-white/30">
                {String(activeProcess + 1).padStart(2, '0')} / 05 · {curProcess.label.replace(/^\d+\s/, '')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveProcess((v) => (v + 1) % PROCESS_STEPS.length)
                  setPaused(true)
                }}
                className="inline-flex items-center gap-1 border border-[#222225] bg-[#000] px-3 py-1.5 font-mono text-xs text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                {t('landing.comparison.next')} <ChevronRight className="h-3.5 w-3.5" />
              </button>
              {/* WCAG 2.2.2：自动轮播必须有显式暂停键；手动切换后进入暂停态 */}
              <button
                type="button"
                onClick={() => setPaused((v) => !v)}
                aria-pressed={paused}
                aria-label={paused ? t('landing.comparison.play') : t('landing.comparison.pause')}
                title={paused ? t('landing.comparison.play') : t('landing.comparison.pause')}
                className="inline-flex h-7 w-7 items-center justify-center border border-[#222225] bg-[#000] text-[#A1A1AA] hover:border-[#3f3f46] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>
            </div>
          </div>

        </section>

        <RhythmBand>{t('landing.rhythm.03')}</RhythmBand>

        <section id="pricing" aria-labelledby="pricing-title" className="border-b border-[#222225] bg-[#000] p-4 sm:p-6">
          <SectionHeader
            eyebrow={`// ${t('landing.pricing.pricingTitle')}`}
            title={String(t('landing.pricing.title'))}
            subtitle={String(t('landing.pricing.subtitle'))}
            titleId="pricing-title"
          />
          <div className="mt-6 grid gap-6 lg:grid-cols-[360px_1fr]">
          <div className="min-w-0 overflow-hidden border border-[#4338CA] bg-[#4338CA] p-6 text-white">
            <div className="inline-flex items-center gap-2 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs tracking-wide text-white/90">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e] landing-status-pulse" aria-hidden="true" /> {t('landing.pricing.goat')}
            </div>
            <div className="mt-3 font-mono text-xs tracking-wide text-white/70">{t('landing.pricing.proLimited')}</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>$19</span>
              <span className="font-mono text-xs text-white/70">{t('landing.pricing.perMonth')}</span>
              <span className="ml-2 font-mono text-xs text-white/50 line-through">$29</span>
              <span className="font-mono text-xs font-medium text-[#22c55e]">{t('landing.pricing.originalPrice')}</span>
            </div>
            <p className="mt-2 font-mono text-xs leading-5 text-white/80">{t('landing.pricing.proDesc')}</p>
            <Link to="/register" className="mt-6 inline-flex h-9 min-h-[44px] sm:min-h-0 w-full items-center justify-center rounded-full bg-[#FAFAFA] px-6 font-mono text-sm font-medium text-[#000] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
              {t('landing.pricing.subscribePro')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </Link>
            <div className="mt-4 flex flex-wrap gap-1.5 font-mono text-xs">
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">Llama3.1</span>
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">Qwen2.5</span>
              <span className="border border-white/20 bg-white/10 px-2 py-0.5">DeepSeek-V3</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs text-white/90">{t('landing.pricing.includes20')}</span>
              <span className="inline-flex items-center gap-1 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs text-white/90">{t('landing.pricing.idleZero')}</span>
              <span className="inline-flex items-center gap-1 border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs text-white/90">{t('landing.pricing.orgScoped', { defaultValue: 'org-scoped' })}</span>
            </div>
          </div>
          <div className="min-w-0 space-y-3">
            <div className="grid gap-px border border-[#222225] bg-[#222225]">
              {[
                { name: t('landing.pricing.tiers.go'), price: '$1', desc: t('landing.pricing.tiers.goDesc'), hl: false },
                { name: t('landing.pricing.tiers.provider'), price: '$15', desc: t('landing.pricing.tiers.providerDesc'), hl: false },
                { name: t('landing.pricing.tiers.pro'), price: '$20', desc: t('landing.pricing.tiers.proDesc'), hl: true },
                { name: t('landing.pricing.tiers.max10'), price: '$100', desc: t('landing.pricing.tiers.max10Desc'), hl: false },
                { name: t('landing.pricing.tiers.max20'), price: '$200', desc: t('landing.pricing.tiers.max20Desc'), hl: false },
              ].map((tier) => (
                <div key={tier.name} className={`flex min-w-0 items-center justify-between gap-4 px-4 py-3 transition-colors duration-150 hover:bg-[#0a0a0a] ${tier.hl ? 'bg-[#111113]' : 'bg-[#000]'}`}>
                  <div className="min-w-0">
                    <div className={`font-mono text-xs font-medium tracking-wide text-[#FAFAFA]`}>{tier.name} {tier.hl ? <span className="ml-1 border border-[#6366F1]/30 bg-[#6366F1]/15 px-1 py-0 text-xs text-[#6366F1]">{t('landing.pricing.recommended')}</span> : null}</div>
                    <div className="font-mono text-xs text-[#71717a]">{tier.desc}</div>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-semibold tracking-tight text-[#FAFAFA]">{tier.price}</span>
                </div>
              ))}
            </div>
            {/* 币种口径说明 — 营销展示美元、平台结算人民币，明示避免混用歧义 */}
            <p className="font-mono text-xs leading-5 text-[#71717a]">{t('landing.pricing.currencyNote')}</p>
            <div className="flex flex-wrap gap-1.5">
              {['GLM-4', 'Qwen2.5', 'DeepSeek-V3', 'Llama3.1', 'Mistral', 'Yi'].map((m) => (
                <span key={m} className="border border-[#222225] bg-[#111113] px-2 py-0.5 font-mono text-xs text-[#A1A1AA]">{m}</span>
              ))}
            </div>
          </div>
          </div>
        </section>

        <section aria-labelledby="testimonials-title" className="border-b border-[#222225] bg-[#000] p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <SectionHeader
              eyebrow={`// ${t('landing.testimonials.title')}`}
              title={String(t('landing.testimonials.heading'))}
              subtitle={String(t('landing.testimonials.subtitle'))}
              titleId="testimonials-title"
            />
            <div className="flex shrink-0 items-center gap-1 pt-1">
              <button type="button" aria-label={t('landing.testimonials.prev')} onClick={() => setTestimonialIdx((v) => (v - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)} className="inline-flex h-7 w-7 items-center justify-center border border-[#222225] bg-[#000] text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"><ChevronLeft className="h-3.5 w-3.5" /></button>
              <button type="button" aria-label={t('landing.testimonials.next')} onClick={() => setTestimonialIdx((v) => (v + 1) % TESTIMONIALS.length)} className="inline-flex h-7 w-7 items-center justify-center border border-[#222225] bg-[#000] text-[#A1A1AA] hover:text-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"><ChevronRight className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {TESTIMONIALS.map((tst, i) => (
              <div key={tst.name} className={`min-w-0 border p-4 transition-colors duration-150 ${i === testimonialIdx ? 'border-[#6366F1]/40 bg-[#11112b]' : 'border-[#222225] bg-[#0a0a0a]'}`}>
                <p className="text-sm leading-6 text-[#FAFAFA]">“{tst.text}”</p>
                <p className="mt-3 font-mono text-xs tracking-wide text-[#A1A1AA]">{tst.name}</p>
                <p className="font-mono text-xs text-[#71717a]">{tst.metric}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-px border border-[#222225] bg-[#222225] md:grid-cols-3">
            <div className="flex min-w-0 flex-col items-center justify-center bg-[#000] px-6 py-6 text-center">
              <div className="font-mono text-xs tracking-wide text-[#6366F1]">{t('landing.testimonials.speed10x')}</div>
              <div className="mt-1 text-sm font-semibold text-[#FAFAFA]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>{t('landing.testimonials.speedDesc')}</div>
              <div className="mt-1 font-mono text-xs text-[#71717a]">{t('landing.testimonials.speedNote')}</div>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center bg-[#0a0a0a] px-6 py-6 text-center">
              <Link to="/register" className="inline-flex h-10 items-center justify-center rounded-full bg-[#4338CA] px-8 font-mono text-sm font-medium text-white hover:bg-[#4338CA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">{t('landing.testimonials.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span></Link>
              <p className="mt-2 font-mono text-xs text-[#71717a]">{t('landing.testimonials.giftNote')}</p>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center bg-[#000] px-6 py-6 text-center">
              <div className="font-mono text-xs tracking-wide text-[#6366F1]">{t('landing.testimonials.defectLess')}</div>
              <div className="mt-1 text-sm font-semibold text-[#FAFAFA]" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>{t('landing.testimonials.defectDesc')}</div>
              <div className="mt-1 font-mono text-xs text-[#71717a]">{t('landing.testimonials.defectNote')}</div>
            </div>
          </div>
        </section>

        <section className="border-b border-[#222225] bg-[#000] px-4 py-8 sm:px-6 sm:py-10" aria-labelledby="faq-title">
          <SectionHeader
            eyebrow={String(t('landing.faq.eyebrow'))}
            title={String(t('landing.faq.title'))}
            subtitle={String(t('landing.faq.subtitle'))}
            titleId="faq-title"
          />
          <div className="mt-6 divide-y divide-[#222225] border-y border-[#222225]">
            {FAQS.map((f, i) => {
              const open = openFaq === i
              return (
                <div key={f.q} className="bg-[#000]">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`faq-${i}`}
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] focus-visible:ring-inset"
                  >
                    <span className="font-mono text-sm font-medium leading-6 text-[#FAFAFA]">{f.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-[#71717a] transition-transform duration-150 ${open ? 'rotate-180 text-[#FAFAFA]' : ''}`} />
                  </button>
                  <div id={`faq-${i}`} hidden={!open} className={open ? 'landing-fade-in pb-4 font-mono text-xs leading-6 text-[#A1A1AA]' : 'hidden'}>
                    {f.a}
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <section className="border-b border-[#222225] bg-[#0a0a0a] px-4 py-8 sm:px-6" aria-labelledby="changelog-title">
          <div className="flex items-start justify-between gap-4">
            <SectionHeader
              eyebrow={String(t('landing.changelog.title'))}
              title={String(t('landing.changelog.heading'))}
              subtitle={String(t('landing.changelog.subtitle'))}
              titleId="changelog-title"
            />
            <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="shrink-0 pt-1 font-mono text-xs text-[#A1A1AA] underline decoration-[#3f3f46] underline-offset-2 hover:text-[#FAFAFA] hover:decoration-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">openapi.yaml →</a>
          </div>
          <div className="mt-4 grid gap-px border border-[#222225] bg-[#222225]">
            {CHANGELOG.map((c) => (
              <div key={c.ver} className="grid gap-4 bg-[#000] p-4 sm:grid-cols-[140px_1fr]">
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-2">
                    <span className={`border px-1.5 py-0.5 font-mono text-xs tracking-wide ${c.tag === 'FEAT' ? 'border-[#6366F1]/30 bg-[#6366F1]/15 text-[#6366F1]' : 'border-[#222225] bg-[#111113] text-[#A1A1AA]'}`}>{c.tag}</span>
                    <span className="font-mono text-xs font-medium text-[#FAFAFA]">{c.ver}</span>
                  </div>
                  <div className="mt-1 font-mono text-xs text-[#71717a]">{c.date}</div>
                </div>
                <ul className="min-w-0 list-disc space-y-1 pl-4 font-mono text-xs leading-5 text-[#A1A1AA]">
                  {c.items.map((it) => <li key={it}>{it}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="cta-title" className="border-b border-[#222225] bg-[#000] px-4 py-10 sm:px-6 sm:py-14">
          <div className="mx-auto max-w-[760px] text-center">
            <SectionHeader
              eyebrow={String(t('landing.cta.hosted'))}
              title={String(t('landing.cta.title'))}
              subtitle={String(t('landing.cta.subtitle'))}
              align="center"
              tone="accent"
              titleId="cta-title"
              titleClassName="mx-auto mt-2 max-w-[22ch] text-balance text-3xl font-semibold leading-none tracking-tight text-[#FAFAFA] sm:text-4xl"
            />
            <div className="mx-auto mt-6 flex max-w-[560px] items-center gap-2 border border-[#222225] bg-[#111113] p-2 text-left">
              <span className="hidden shrink-0 font-mono text-xs text-[#71717a] sm:inline"> $ </span>
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-xs leading-5 text-[#FAFAFA]">npx infertrain deploy ./my-model --gpu auto</code>
              <Link to="/register" className="hidden shrink-0 items-center justify-center rounded-full bg-[#4338CA] px-5 py-1.5 font-mono text-xs font-medium text-white hover:bg-[#4338CA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:inline-flex">{t('landing.cta.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span></Link>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <Link to="/register" className="inline-flex h-10 items-center justify-center rounded-full bg-[#4338CA] px-8 font-mono text-sm font-medium text-white hover:bg-[#4338CA]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] sm:hidden">{t('landing.cta.startUsing')} →</Link>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center rounded-full border border-[#222225] bg-[#000] px-6 font-mono text-xs font-medium text-[#FAFAFA] hover:border-[#3f3f46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">{t('landing.cta.viewSpec')}</a>
              <span className="font-mono text-xs text-[#71717a]">{t('landing.cta.giftNote')}</span>
            </div>
          </div>
        </section>

        <section className="hidden border-b border-[#222225] bg-[#0a0a0a] px-4 py-3 sm:flex items-center justify-center gap-6 font-mono text-xs tracking-wide text-[#71717a]" aria-hidden="true">
          <span className="inline-flex items-center gap-1.5"><Terminal className="h-3.5 w-3.5" /> {t('landing.band.terminal')}</span>
          <span className="inline-flex items-center gap-1.5"><Database className="h-3.5 w-3.5" /> {t('landing.band.datasets')}</span>
          <span className="inline-flex items-center gap-1.5"><Layers className="h-3.5 w-3.5" /> {t('landing.band.models')}</span>
          <span className="inline-flex items-center gap-1.5"><Rocket className="h-3.5 w-3.5" /> {t('landing.band.deploy')}</span>
          <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5" /> {t('landing.band.training')}</span>
          <span className="inline-flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" /> {t('landing.band.billing')}</span>
          <span className="inline-flex items-center gap-1.5"><Activity className="h-3.5 w-3.5" /> {t('landing.band.observability')}</span>
        </section>

        <footer className="flex min-w-0 flex-wrap items-center justify-between gap-2 bg-[#0a0a0a] px-4 py-3 font-mono text-xs leading-5 text-[#71717a] sm:px-6">
          <span>{t('landing.footer.copy')}</span>
          <Link to="/dashboard" className="shrink-0 text-[#A1A1AA] underline decoration-[#3f3f46] underline-offset-2 hover:text-[#FAFAFA] hover:decoration-[#FAFAFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]">{t('landing.footer.goDashboard')}</Link>
        </footer>
      </div>
    </div>
  )
}
