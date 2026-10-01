import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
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
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { DEPLOYMENT_MAIN_FLOW, EVAL_MAIN_FLOW, TRAINING_STEPPER_FLOW } from '@/lib/states'
import { SK } from '@/lib/storageKeys'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Logo } from '@/components/Logo'
import { StreamAmbience } from '@/components/StreamAmbience'
import { Starfield } from '@/components/Starfield'
import { Aurora } from '@/components/Aurora'
import { TickerTape } from '@/components/TickerTape'
import { DemoVideoModal } from '@/components/DemoVideoModal'
import { ContactModal } from '@/components/ContactModal'

import { captureReferralCode, markAcquisitionEntry } from '@/lib/acquisition'
import { announcementsKeys, announcementTitle, announcementBody, announcementActionPath, fetchPublicAnnouncements } from '@/lib/resources/announcements'

type Feature = { n: string; title: string; desc: string; bold?: boolean }

// Hero 右栏：控制台生命周期切片 —— 不是终端（真实用户不进终端），复刻详情页的
// 真实状态机：部署 creating→ready / 训练 queued→completed / 评测 queued→completed，
// 三轮循环。状态徽章与点线步进全部来自 states.ts + badge.tsx 的真实词汇。
type DemoDomain = 'deployment' | 'training' | 'eval'

const DEMO_CYCLES: ReadonlyArray<{
  crumbKey: string
  name: string
  domain: DemoDomain
  flow: readonly string[]
  specsKey: string
  pendingKey: string
  result: ReadonlyArray<{ key: string; cls: string }>
}> = [
  {
    crumbKey: 'deployments.title',
    name: 'my-qwen-7b',
    domain: 'deployment',
    flow: DEPLOYMENT_MAIN_FLOW,
    specsKey: 'specsDeploy',
    pendingKey: 'deploymentDetail.details.availableWhenReady',
    result: [
      { key: 'deployLine1', cls: 'text-enterprise-text' },
      { key: 'deployLine2', cls: 'text-enterprise-muted' },
      { key: 'deployLine3', cls: 'text-enterprise-success' },
    ],
  },
  {
    crumbKey: 'training.title',
    name: 'ft-qwen-lora',
    domain: 'training',
    flow: TRAINING_STEPPER_FLOW,
    specsKey: 'specsTrain',
    pendingKey: 'trainingDetail.nullUntilCompleted',
    result: [
      { key: 'trainLine1', cls: 'text-enterprise-text' },
      { key: 'trainLine2', cls: 'text-enterprise-muted' },
      { key: 'trainLine3', cls: 'text-enterprise-success' },
    ],
  },
  {
    crumbKey: 'eval.title',
    name: 'mmlu-qwen-7b',
    domain: 'eval',
    flow: EVAL_MAIN_FLOW,
    specsKey: 'specsEval',
    pendingKey: 'trainingDetail.nullUntilCompleted',
    result: [
      { key: 'evalLine1', cls: 'text-enterprise-text' },
      { key: 'evalLine2', cls: 'text-enterprise-muted' },
      { key: 'evalLine3', cls: 'text-enterprise-success' },
    ],
  },
]

const DEMO_STEP_MS = 1100
const DEMO_HOLD_MS = 4000

function HeroDeployment({ onCopyEndpoint }: { onCopyEndpoint?: () => void }) {
  const { t } = useTranslation()
  const [cycleIdx, setCycleIdx] = useState(0)
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(false)
  const [prefersReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  const cycle = DEMO_CYCLES[cycleIdx % DEMO_CYCLES.length]!
  const state = cycle.flow[Math.min(step, cycle.flow.length - 1)] ?? cycle.flow[0]!
  const done = step >= cycle.flow.length - 1
  const stateLabel = humanStateLabel(state, { t, domain: cycle.domain }).label

  useEffect(() => {
    if (prefersReduced) {
      setCycleIdx(0)
      setStep(DEMO_CYCLES[0]!.flow.length - 1)
      return
    }
    setCycleIdx(0)
    setStep(0)
    setPaused(false)
  }, [prefersReduced])

  useEffect(() => {
    if (prefersReduced || paused) return
    const id = window.setTimeout(() => {
      if (step < cycle.flow.length - 1) {
        setStep(step + 1)
      } else {
        setStep(0)
        setCycleIdx((c) => c + 1)
      }
    }, done ? DEMO_HOLD_MS : DEMO_STEP_MS)
    return () => window.clearTimeout(id)
  }, [step, cycle.flow.length, done, paused, prefersReduced])

  const handleReplay = () => {
    setCycleIdx(0)
    setStep(0)
    setPaused(false)
  }

  const ghostBtn = 'inline-flex h-7 w-7 items-center justify-center text-enterprise-subtle transition-colors hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'

  return (
    <div className="flex flex-col gap-3" role="region" aria-label={String(t('landing.hero.demoHint'))}>
      <div key={cycleIdx} aria-hidden="true" className="landing-fade-in">
        {/* 面包屑 + 实时状态徽章 —— 同详情页头部 */}
        <div className="flex items-center gap-1.5 font-mono text-xs">
          <span className="text-enterprise-muted">{t(cycle.crumbKey)}</span>
          <span className="text-enterprise-subtle">/</span>
          <span className="font-medium text-enterprise-text">{cycle.name}</span>
          <span key={state} className={`ml-auto inline-flex items-center ${done ? 'landing-stamp' : ''}`}>
            <Badge variant={stateBadge(state, cycle.domain)} className="font-mono text-xs">{stateLabel}</Badge>
          </span>
        </div>

        {/* 极简步进：圆点 + 连接线 —— 点数即步骤数，当前状态由徽章表达 */}
        <div className="mt-4 flex items-center gap-1.5">
          {cycle.flow.map((s, i) => {
            const reached = i <= step
            const isLast = i === cycle.flow.length - 1
            const active = i === step && !done
            return (
              <Fragment key={s}>
                {i > 0 ? <span className={`h-px min-w-2 flex-1 transition-colors duration-500 ${reached ? 'bg-enterprise-indigo' : 'bg-enterprise-border'}`} /> : null}
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300 ${reached ? (isLast ? 'bg-enterprise-success' : 'bg-enterprise-indigo') : 'bg-enterprise-border'} ${active ? 'landing-status-pulse' : ''}`} />
              </Fragment>
            )
          })}
        </div>

        <p className="mt-4 font-mono text-xs text-enterprise-muted">{t(`landing.hero.demo.${cycle.specsKey}`)}</p>

        {/* 结果块 —— 终态揭示；固定高避免布局跳动 */}
        <div className="mt-3 flex h-[76px] flex-col justify-center border-t border-enterprise-border pt-3 font-mono text-xs">
          {done ? (
            <div className="landing-fade-in">
              {cycle.result.map((row, i) => (
                <div key={row.key} className={`${row.cls} ${i > 0 ? 'mt-1' : ''}`}>{t(`landing.hero.demo.${row.key}`)}</div>
              ))}
            </div>
          ) : (
            <div className="text-enterprise-subtle">{t(cycle.pendingKey)}</div>
          )}
        </div>
      </div>
      <span className="sr-only">{String(t('landing.hero.demo.controls.live'))}</span>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          aria-label={paused ? String(t('landing.hero.demo.controls.play')) : String(t('landing.hero.demo.controls.pause'))}
          title={paused ? String(t('landing.hero.demo.controls.play')) : String(t('landing.hero.demo.controls.pause'))}
          className={ghostBtn}
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={handleReplay}
          aria-label={String(t('landing.hero.demo.controls.replay'))}
          title={String(t('landing.hero.demo.controls.replay'))}
          className={ghostBtn}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        {onCopyEndpoint ? (
          <button
            type="button"
            onClick={onCopyEndpoint}
            aria-label={String(t('landing.hero.copyCommand'))}
            title={String(t('landing.hero.copyCommand'))}
            className={ghostBtn}
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        ) : null}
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

// 社会证明位 — 素材待补（先占位）。为空时整段不渲染，页面上不留空壳；
// 填一条即上线。形状固定为 ProofItem，不要再建组件。
type ProofItem = { quote: string; author: string; role: string; metric?: string }
const PROOF_ITEMS: ReadonlyArray<ProofItem> = []

// Hero 复制按钮与 CTA 段共用的同一条命令 —— 单一来源，避免两处漂移；
// 缺 host 与鉴权头就不可运行，所以都写全。model 是部署名（gateway 契约），
// host 取 openapi.yaml servers 的线上单 host。
const CURL_SNIPPET =
  `curl https://togence.com/v1/chat/completions \\\n` +
  `  -H "Authorization: Bearer sk-..." -H "Content-Type: application/json" \\\n` +
  `  -d '{"model":"my-deployment","messages":[{"role":"user","content":"hi"}]}'`

export function Landing() {
  const { t, i18n } = useTranslation()
  const { user, refresh } = useAuth()
  const [terminalCopied, setTerminalCopied] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  // 公告条内容来自平台公告板（公开端点，登录前可读）。失败/为空静默回退到
  // 静态文案 —— 落地页不在访客面前亮错误态。staleTime 给足：公告是天级变更。
  const announcementsQ = useQuery({
    queryKey: announcementsKeys.public,
    queryFn: fetchPublicAnnouncements,
    staleTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  })
  const topAnnouncement = announcementsQ.data?.[0] ?? null

  // 关闭态记被关公告的 id —— 新公告（不同 id）下次照常出现；无公告回退
  // 静态文案时哨兵值 'static' 维持旧的"本 session 关过不再见"行为。
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined' ? window.sessionStorage.getItem(SK.landingAnnouncementClosed) : null
    } catch {
      return null
    }
  })

  // AuthGate 跳过公开路径 — landing 自己验一次会话，导航才能按登录态切换；
  // 顺带收下邀请链接的 ?ref= 码（ADR-0042），组织落成后由 ReferralBind 绑定。
  useEffect(() => {
    void refresh()
    captureReferralCode(window.location.search)
  }, [refresh])

  const closeAnnouncement = () => {
    const key = topAnnouncement?.id ?? 'static'
    setDismissedAnnouncement(key)
    try {
      window.sessionStorage.setItem(SK.landingAnnouncementClosed, key)
    } catch {
      // ignore
    }
  }

  const announcementVisible = topAnnouncement
    ? dismissedAnnouncement !== topAnnouncement.id
    : dismissedAnnouncement !== 'static'

  // 注册 CTA 归因：点注册时记下入口渠道与来源，供新组织落成后的 referral
  // 绑定随事实上报（ADR-0042 —— 不再发无条件赠金）。已登录时这些 CTA 跳
  // 控制台，不记 —— 不替既有组织重复触发绑定。
  const onSignupCta = () => {
    if (!user) markAcquisitionEntry('landing')
  }

  // CTA 跑马灯条目 — 全部复用现有文案 key，装饰性循环
  const tickerItems = [
    t('landing.hero.metrics.deploy10x'),
    t('landing.features.01.title'),
    t('landing.hero.metrics.idleZero'),
    t('landing.features.02.title'),
    t('landing.supportedModels'),
    t('landing.features.05.title'),
    t('landing.features.03.title'),
    t('landing.features.06.title'),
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


  const handleTerminalCopy = async () => {
    try {
      await navigator.clipboard.writeText(CURL_SNIPPET)
      setTerminalCopied(true)
      window.setTimeout(() => setTerminalCopied(false), 2000)
    } catch {
      setTerminalCopied(false)
    }
  }


  return (
    <div className="min-h-screen overflow-x-hidden bg-enterprise-bg text-enterprise-text antialiased">
      <div className="mx-auto max-w-[1280px] border-x border-enterprise-border bg-enterprise-bg">
        {/* 公告栏 — 移动端只保留一句并整体截断，关闭按钮按惯例置于右侧。
            有运营公告时渲染置顶条目（kind 徽章 + 标题 + 可选 CTA），否则沿用
            静态文案兜底；同一容器两种内容高度相近，不引入 CLS。 */}
        {announcementVisible ? (
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-enterprise-border bg-enterprise-raised px-4 py-2 font-mono text-xs leading-5 text-enterprise-muted">
            <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden whitespace-nowrap">
              {topAnnouncement ? (
                <>
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
                    <span className="text-enterprise-dim">[{t(`announcements.kind.${topAnnouncement.kind}`)}]</span>
                    <span className="truncate text-enterprise-text">{announcementTitle(topAnnouncement, i18n.language ?? 'zh')}</span>
                  </span>
                  {announcementBody(topAnnouncement, i18n.language ?? 'zh') ? (
                    <>
                      <span className="hidden text-enterprise-dim sm:inline" aria-hidden="true">·</span>
                      <span className="hidden truncate sm:inline">{announcementBody(topAnnouncement, i18n.language ?? 'zh')}</span>
                    </>
                  ) : null}
                  {announcementActionPath(topAnnouncement) ? (
                    <Link
                      to={announcementActionPath(topAnnouncement)!}
                      className="hidden shrink-0 text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo md:inline"
                    >
                      {t('announcements.cta')}
                    </Link>
                  ) : null}
                </>
              ) : (
                <>
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
                    <span className="text-enterprise-text">{t('landing.newUserGift')}</span>
                  </span>
                  <span className="hidden text-enterprise-dim sm:inline" aria-hidden="true">·</span>
                  <span className="hidden sm:inline">{t('landing.coldStart')}</span>
                  <span className="hidden text-enterprise-dim md:inline" aria-hidden="true">·</span>
                  <span className="hidden truncate md:inline">{t('landing.supportedModels')}</span>
                </>
              )}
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

        <header className="flex h-16 min-w-0 items-center justify-between gap-4 border-b border-enterprise-border bg-enterprise-bg px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              <span className="flex min-w-0 items-center gap-2.5 font-mono text-xs tracking-wide text-enterprise-text">
                <Logo className="h-9 w-auto sm:h-10" /> <span className="hidden text-enterprise-muted sm:inline">{t('landing.brand.enterprise')}</span>
              </span>
            </Link>
          </div>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label={t('landing.nav.mainNav')}>
            <a href="#features" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.features')}</a>
            <a href="#delivery" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.delivery')}</a>
            <a href="#pricing" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.pricing')}</a>
            <a href="#compare" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.compare')}</a>
            <a href="#faq" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.faq')}</a>
            <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.apiSpec')}</a>
            <button type="button" onClick={() => setContactOpen(true)} className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.nav.contact')}</button>
            <LanguageSwitch compact className="hidden sm:inline-flex" />
            <ThemeToggle compact className="hidden sm:inline-flex" />
            {user ? (
              <Link to="/dashboard" className="inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-5 text-xs font-medium tracking-wide text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg">{t('landing.nav.console')}</Link>
            ) : (
              <>
                <Link to="/login" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('auth.login')}</Link>
                <Link to="/register" onClick={onSignupCta} className="inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-5 text-xs font-medium tracking-wide text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg">{t('landing.nav.register')}</Link>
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
              <a href="#delivery" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.delivery')}</a>
              <a href="#pricing" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.pricing')}</a>
              <a href="#compare" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.compare')}</a>
              <a href="#faq" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.faq')}</a>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.apiSpec')}</a>
              <button type="button" onClick={() => { setMobileNavOpen(false); setContactOpen(true) }} className="px-4 py-2.5 text-left font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{t('landing.nav.contact')}</button>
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

        <section className="relative isolate grid items-start gap-8 border-b border-enterprise-border px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-6 lg:py-20">
          <StreamAmbience />
          <div className="min-w-0 max-w-[720px]">
            <div className="inline-flex items-center gap-1.5 rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs text-enterprise-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" /> {t('landing.hero.topBadge')}
            </div>
            <h1
              className="mt-6 font-semibold leading-[1.0] tracking-[-0.03em] text-enterprise-text landing-grid-reveal [overflow-wrap:anywhere]"
              style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif', fontSize: 'clamp(38px, 10vw, 76px)' }}
            >
              {/* 不刷遮 stream 底色——彗星 z:-1 真在文字之下后，bg 反而成了
                  比字形宽的隐形遮挡带；字隙间露出彗尾正是想要的效果。
                  两行不对称：title1 是钩子放大（clamp 上限同为 76px，桌面端恢复同号） */}
              <span style={{ fontSize: 'clamp(50px, 13vw, 76px)' }}>{t('landing.hero.title1')}</span>
              <br />
              <span className="text-enterprise-indigo">{t('landing.hero.title2')}</span>
            </h1>
            <p className="mt-4 max-w-[60ch] text-sm leading-7 text-enterprise-muted" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
              {t('landing.hero.subtitle')}
            </p>


            <div className="mt-6 flex flex-wrap gap-3">
              <Link to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className="inline-flex h-11 min-h-[44px] items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg">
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

            <p className="mt-4 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.hero.grantNote')}</p>

            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs text-enterprise-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" /> {t('landing.hero.authBadges.0')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-muted" aria-hidden="true" /> {t('landing.hero.authBadges.1')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-muted" aria-hidden="true" /> {t('landing.hero.authBadges.2')}</span>
            </div>
          </div>

          <div className="min-w-0 lg:block">
            <div className="relative overflow-hidden rounded-card border border-enterprise-border bg-enterprise-surface shadow-hairline landing-grid-reveal">
              <div className="relative flex h-8 items-center gap-1.5 border-b border-enterprise-border px-3">
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="ml-auto font-mono text-xs text-enterprise-subtle" aria-hidden="true">console</span>
              </div>
              <div className="relative p-4">
                <HeroDeployment onCopyEndpoint={handleTerminalCopy} />
              </div>
            </div>
            {terminalCopied ? (
              <p className="mt-2 font-mono text-xs text-enterprise-success landing-fade-in" role="status">{t('landing.hero.copied')}</p>
            ) : (
              <p className="mt-2 font-mono text-xs tracking-wide text-enterprise-muted" aria-hidden="true">{t('landing.hero.demoHint')}</p>
            )}

          </div>
        </section>

        {/* 信任条 — 权重可带走是钦定差异化，置顶一句话 */}
        <section className="border-b border-enterprise-border bg-enterprise-raised px-4 py-6 sm:px-6">
          <p className="mx-auto max-w-[80ch] text-center text-sm font-medium leading-7 text-enterprise-text">{t('landing.trust.line')}</p>
          <p className="mt-1 text-center font-mono text-xs text-enterprise-subtle">{t('landing.trust.sub')}</p>
        </section>

        {/* 社会证明 — PROOF_ITEMS 为空则整段不渲染（素材待补，先占位） */}
        {PROOF_ITEMS.length > 0 ? (
          <section id="proof" aria-labelledby="proof-title" className="scroll-mt-16 border-b border-enterprise-border bg-enterprise-bg py-16 sm:py-24">
            <div className="px-4 sm:px-6">
              <SectionHeader
                eyebrow={String(t('landing.proof.eyebrow'))}
                title={String(t('landing.proof.title'))}
                subtitle={String(t('landing.proof.subtitle'))}
                align="center"
                titleId="proof-title"
              />
            </div>
            <div className="mt-10 grid gap-px border-y border-enterprise-border bg-enterprise-border md:grid-cols-2">
              {PROOF_ITEMS.map((p) => (
                <figure key={p.quote} className="min-w-0 bg-enterprise-bg p-6 sm:p-8">
                  <blockquote className="text-sm leading-6 text-enterprise-text">{p.quote}</blockquote>
                  <figcaption className="mt-3 font-mono text-xs leading-5 text-enterprise-muted">
                    {p.author} · {p.role}
                    {p.metric ? <span className="ml-2 text-enterprise-text">{p.metric}</span> : null}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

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
            {FEATURES.map((f) => {
              return (
                <div
                  key={f.n}
                  className="group min-w-0 bg-enterprise-bg p-6 transition-colors duration-150 hover:bg-enterprise-raised focus-within:bg-enterprise-raised sm:p-8"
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

        {/* 交付团队段 — C/C′ 入口：按项目计费 + eval 验收件 + 对公普票 + 私有化部署许可 + 微信咨询 */}
        <section id="delivery" aria-labelledby="delivery-title" className="relative isolate scroll-mt-16 border-b border-enterprise-border bg-enterprise-bg py-16 sm:py-24">
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.delivery.eyebrow'))}
              title={String(t('landing.delivery.title'))}
              subtitle={String(t('landing.delivery.subtitle'))}
              align="left"
              titleId="delivery-title"
              titleClassName="text-balance text-3xl sm:text-4xl"
            />
          </div>
          <div className="mt-10 grid gap-px border-y border-enterprise-border bg-enterprise-border lg:grid-cols-2">
            <ul className="flex min-w-0 flex-col justify-center gap-4 bg-enterprise-bg p-6 sm:p-8">
              {(['b1', 'b2', 'b3', 'b4'] as const).map((k) => (
                <li key={k} className="flex items-center gap-2 font-mono text-xs leading-5 text-enterprise-text">
                  <span className="h-1.5 w-1.5 shrink-0 bg-enterprise-indigo" aria-hidden="true" />
                  {t(`landing.delivery.${k}`)}
                </li>
              ))}
            </ul>
            <div className="landing-keep-dark min-w-0 bg-enterprise-bg p-6 text-white sm:p-8">
              <h3 className="text-xl leading-tight tracking-tight" style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif' }}>{t('landing.delivery.cardTitle')}</h3>
              <p className="mt-2 font-mono text-xs leading-5 text-white/80">{t('landing.delivery.cardDesc')}</p>
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="mt-6 inline-flex h-9 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-inverse"
              >
                {t('landing.delivery.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </button>
            </div>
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
          <div className="mt-10 grid gap-px border-y border-enterprise-border bg-enterprise-border lg:grid-cols-2">
          <div className="min-w-0 bg-enterprise-bg p-6 sm:p-8">
            <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.pricing.tokens')}</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight text-enterprise-text" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>{t('landing.pricing.tokensPrice')}</span>
            </div>
            <p className="mt-2 font-mono text-xs leading-5 text-enterprise-muted">{t('landing.pricing.tokensDesc')}</p>
            <Link to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className="mt-6 inline-flex h-9 min-h-[44px] sm:min-h-0 w-full items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg">
              {t('landing.pricing.tokensCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </Link>
            <div className="mt-4 flex flex-wrap gap-1.5 font-mono text-xs text-enterprise-muted">
              <span className="border border-enterprise-border px-2 py-0.5">Llama3.1</span>
              <span className="border border-enterprise-border px-2 py-0.5">Qwen2.5</span>
              <span className="border border-enterprise-border px-2 py-0.5">DeepSeek-V3</span>
            </div>
          </div>
          <div className="landing-keep-dark min-w-0 bg-enterprise-bg p-6 text-white sm:p-8">
            <p className="font-mono text-xs tracking-wide text-white/60">{t('landing.pricing.reserved')}</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>{t('landing.pricing.reservedPrice')}</span>
            </div>
            <p className="mt-2 font-mono text-xs leading-5 text-white/80">{t('landing.pricing.reservedDesc')}</p>
            <Link to={user ? '/deployments/new' : '/register'} onClick={onSignupCta} className="mt-6 inline-flex h-9 min-h-[44px] sm:min-h-0 w-full items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-inverse">
              {t('landing.pricing.reservedCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </Link>
          </div>
          </div>
          <div className="flex min-w-0 flex-col justify-center gap-6 border-b border-enterprise-border bg-enterprise-bg p-6 sm:p-8 lg:p-10">
            {/* ADR-0041 Track B — 时长档位起价（24G 档，源卡时 × 时长 × 档位系数 1.8/1.4/1.3/1.15） */}
            <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.pricing.tierCaption')}</p>
            <div className="grid gap-px border border-enterprise-border bg-enterprise-border sm:grid-cols-2 lg:grid-cols-4">
              {(['day', 'week', 'month', 'quarter'] as const).map((key) => (
                <div key={key} className="bg-enterprise-bg p-4">
                  <p className="font-mono text-sm font-semibold tracking-tight text-enterprise-text">{t(`landing.pricing.tier.${key}`)}</p>
                  <p className="mt-1 font-mono text-lg font-semibold tracking-tight text-enterprise-text">{t(`landing.pricing.tierPrice.${key}`)}</p>
                  <p className="mt-1 text-xs leading-5 text-enterprise-muted">{t(`landing.pricing.tierDesc.${key}`)}</p>
                </div>
              ))}
            </div>
            <p className="font-mono text-xs leading-5 text-enterprise-muted">{t('landing.pricing.tierNote')}</p>
          </div>
        </section>

        <section id="compare" aria-labelledby="compare-title" className="relative isolate scroll-mt-16 border-b border-enterprise-border bg-enterprise-bg py-16 sm:py-24">
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.compare.eyebrow'))}
              title={String(t('landing.compare.title'))}
              subtitle={String(t('landing.compare.subtitle'))}
              align="left"
              titleId="compare-title"
              titleClassName="text-balance text-3xl sm:text-4xl"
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
                  <div id={`faq-${i}`} hidden={!open} className={open ? 'landing-fade-in whitespace-pre-line mx-auto max-w-[800px] px-4 pb-4 text-xs leading-6 text-enterprise-muted sm:px-6' : 'hidden'}>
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
              <span className="hidden shrink-0 font-mono text-xs text-enterprise-subtle sm:inline"> &gt; </span>
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-xs leading-5 text-enterprise-text">{CURL_SNIPPET}</code>
              <Link to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className="hidden shrink-0 items-center justify-center rounded-full bg-enterprise-indigo px-5 py-1.5 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{t('landing.cta.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span></Link>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <Link to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className="inline-flex h-10 items-center justify-center rounded-full bg-enterprise-indigo px-8 text-sm font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:hidden">{t('landing.cta.startUsing')} →</Link>
              <button type="button" onClick={() => setContactOpen(true)} className="inline-flex h-10 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-6 text-xs font-medium text-enterprise-text hover:border-enterprise-dim focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.cta.bookDemo')}</button>
              <a href="/openapi.yaml" target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-bg px-6 text-xs font-medium text-enterprise-text hover:border-enterprise-dim focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.cta.viewSpec')}</a>
              <span className="font-mono text-xs text-enterprise-subtle">{t('landing.cta.giftNote')}</span>
            </div>
          </div>
        </section>


        <footer className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-enterprise-raised px-4 py-3 font-mono text-xs leading-5 text-enterprise-subtle sm:px-6">
          <span>{t('landing.footer.copy')}</span>
          <nav aria-label={t('landing.nav.mainNav')} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <a href="#features" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.features')}</a>
            <a href="#delivery" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.delivery')}</a>
            <a href="#pricing" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.pricing')}</a>
            <a href="#compare" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.compare')}</a>
            <a href="#faq" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.faq')}</a>
            <a href="/openapi.yaml" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.apiSpec')}</a>
            <button type="button" onClick={() => setContactOpen(true)} className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.nav.contact')}</button>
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
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  )
}
