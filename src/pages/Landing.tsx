import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Check,
  ChevronDown,
  Code2,
  Copy,
  Database,
  FileCheck2,
  GraduationCap,
  Menu,
  MessageCircle,
  Pause,
  Play,
  QrCode,
  Receipt,
  RotateCcw,
  Rocket,
  ScanSearch,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '@/stores/auth'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { DEPLOYMENT_MAIN_FLOW, EVAL_MAIN_FLOW, TRAINING_STEPPER_FLOW } from '@/lib/states'
import { SK } from '@/lib/storageKeys'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { Logo } from '@/components/Logo'
import { StreamAmbience } from '@/components/StreamAmbience'
import { TickerTape } from '@/components/TickerTape'
import { DemoVideoModal } from '@/components/DemoVideoModal'
import { ContactModal } from '@/components/ContactModal'

import { captureReferralCode, markAcquisitionEntry } from '@/lib/acquisition'
import { announcementsKeys, announcementTitle, announcementBody, announcementActionPath, fetchPublicAnnouncements } from '@/lib/resources/announcements'

// ─── 占位素材（PLACEHOLDER）────────────────────────────────────────────────
// 以下均为版面占位，不是真实统计或已获授权内容。运营替换点：
//   · ARTIFACTS      → 运营「自己真实跑通一遍」后换成实录导出值；页面上已标「示例」，
//     示例值上线可接受（主张是格式可复算，不是某个客户的真实账单），实录值更好
//   · CUSTOMERS / PROOF_ITEMS → 客户授权后逐条填入；空数组 = 对应子块整块不渲染
//     （设计伙伴条款里写明署名授权——签不签本身就是付费意愿验证）
//   · 等保徽章        → 资质文件核对后改 landing.delivery.comp2 文案
//   · 二维码          → 真实 QR <img> 替换 <QrCode> 占位图标
//   · MODEL_PRICE_ROWS → 卡1 价目表（必须替换）：输入/输出分价与上下文窗口就位后替换「待定」格
//     —— openapi 现只有混合价 perMillionTokensCents，输入/输出拆分是后端后续字段

// 证物卡 ×3 — 平台自身产出的三样东西（账单 / 评测报告 / 部署时间轴）。没有真实客户
// 的阶段，这一段唯一的主张是「可复算」：账单与评测的值是演示组织的示例数据（caption
// 已标「示例」），时间轴是 hero 实时演示的真实流程。虚构的运营大数（48 团队/1.4B/99.97%）
// 与客户署名已随 ba4fede 进入历史——它们是「素材就位后」的目标版式，发布红线见下。
const ARTIFACTS: ReadonlyArray<{ cap: string; lines: ReadonlyArray<string> }> = [
  { cap: 'a1Caption', lines: ['a1Line1'] },
  { cap: 'a2Caption', lines: ['a2Line1'] },
  { cap: 'a3Caption', lines: ['a3Line1'] },
]

// 客户带 — 空置管道：拿到署名授权后逐条填入 { name, vertical }（行业子标签对垂类
// 买家比品牌名重要），空数组 = 整块不渲染。发布红线：未授权署名一律不得上线（广告法）。
const CUSTOMERS: ReadonlyArray<{ name: string; vertical: string }> = []

// 卡1「调用目录模型」价目表 — 模型名与输入/输出/上下文三列全部为占位（PLACEHOLDER，必须替换），
// 价格/上下文格现渲染 landing.pricing.priceTbd，待后端目录给出分价与窗口字段后回填真实值。
const MODEL_PRICE_ROWS = ['Llama 3.1', 'Qwen 2.5', 'DeepSeek-V3'] as const

type Feature = { n: string; title: string; desc: string; icon?: LucideIcon; large?: boolean }

// Hero 右栏：控制台生命周期切片 —— 不是终端（真实用户不进终端），复刻详情页的
// 真实状态机：部署 creating→ready（含首请求 503 cold_start→唤醒→200 的完整冷启动
// 剧本，全部契约词汇 §4.3）/ 训练 queued→completed / 评测 queued→completed，
// 三轮循环。状态徽章与点线步进全部来自 states.ts + badge.tsx 的真实词汇。
type DemoDomain = 'deployment' | 'training' | 'eval'

/** 剧本的一步：state 驱动徽章与步进点，lines 出现时结果区亮行（否则显示 pending 文案）。 */
type DemoLine = { key: string; cls: string; sec?: true }
type DemoPhase = { state: string; lines?: ReadonlyArray<DemoLine>; holdMs?: number }

const DEMO_CYCLES: ReadonlyArray<{
  crumbKey: string
  name: string
  domain: DemoDomain
  flow: readonly string[]
  specsKey: string
  pendingKey: string
  result: ReadonlyArray<DemoLine>
  /** 部署轮的冷启动剧本；训练/评测不给，按 flow 线性展开（见 linearPhases）。 */
  phases?: ReadonlyArray<DemoPhase>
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
    phases: [
      { state: 'creating' },
      { state: 'provisioning' },
      { state: 'loading' },
      // 首请求打向刚就绪的部署 —— 缩容至零的端点此刻正在唤醒，网关按 §4.3 答 503 + Retry-After
      {
        state: 'ready',
        holdMs: 1500,
        lines: [
          { key: 'deployLine1', cls: 'text-enterprise-text' },
          { key: 'deployLine2', cls: 'text-enterprise-muted' },
        ],
      },
      { state: 'cold_starting', holdMs: 3400, lines: [
        { key: 'coldLine', cls: 'text-enterprise-danger' },
        { key: 'coldWait', cls: 'text-enterprise-muted', sec: true },
      ] },
      {
        state: 'ready',
        lines: [
          { key: 'deployLine1', cls: 'text-enterprise-text' },
          { key: 'deployLine2', cls: 'text-enterprise-muted' },
          { key: 'deployLine3', cls: 'text-enterprise-success' },
        ],
      },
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

/** 训练/评测轮的剧本：flow 逐步推进、终态亮结果行 —— 与旧版单步行为一致。 */
function linearPhases(flow: readonly string[], result: ReadonlyArray<DemoLine>): ReadonlyArray<DemoPhase> {
  return flow.map((state, i) => (i < flow.length - 1 ? { state } : { state, lines: result }))
}

/** 轮次的实际剧本 —— 显式 phases（部署冷启动）或按 flow 线性展开（训练/评测）。 */
function cyclePhases(cycle: (typeof DEMO_CYCLES)[number]): ReadonlyArray<DemoPhase> {
  return cycle.phases ?? linearPhases(cycle.flow, cycle.result)
}

const DEMO_STEP_MS = 1100
const DEMO_HOLD_MS = 4000
/** 冷启动唤醒段的压缩读秒：真机 Retry-After 是 5s，演示压到 ~3s（5→1，步进 650ms）。 */
const DEMO_WAKE_FROM = 5
const DEMO_WAKE_TICK_MS = 650

// 大标题字体栈 — Geist（latin 展示体）后显式接 CJK：zh 字形不再落到无配对的
// system-ui（中英混排字重跳变），与 index.css :lang(zh) 的标题配对同族。
const HEAD_FONT =
  'Geist, "Public Sans", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'

// Bento 大瓦片 A「永远选对配置」— 卡型与相对成本条。条宽 ∝ /gpu/catalog
// pricePerSecondCny（0.0061/0.0034/0.0021/0.0012 CNY/s 归一化），不显示绝对价格：
// 实际价格下单前可预览，避免落地页与目录价漂移。
const GPU_TIERS = [
  { id: 'A100-80G', bar: 100, valuePick: false },
  { id: 'A100-40G', bar: 56, valuePick: false },
  { id: 'L20-48G', bar: 34, valuePick: false },
  { id: '4090-24G', bar: 20, valuePick: true },
] as const

// Bento 大瓦片 B「训练完就是新版本」— 版本差异数字与 hero 演示同源
// （landing.hero.demo.trainLine2 的 0.82 → 0.31），不另造指标。
const VERSION_ROWS = [
  { label: 'v1.0', loss: '0.82', current: false },
  { label: 'v2.0', loss: '0.31', current: true },
] as const

// 功能小瓦片切片 — 每格主张的「微缩证物」（纯图形，零新增文案；GPU 条/点线/状态色
// 全部复用页面既有词汇，坐在剖面线带上）：
//   01 模型识别 = 文件行 + ✓   04 代码接入 = 语法高亮色块
//   05 冷启动   = 503→唤醒→200 时间轴（hero 剧本的静态版）   06 选卡 = 卡型条 + 选中格
function StripDetect() {
  return (
    <div className="flex w-full flex-col gap-1.5">
      {[86, 64, 74].map((w, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="h-1.5 min-w-0 bg-enterprise-border-strong" style={{ width: `${w}%` }} />
          <Check className="h-3 w-3 shrink-0 text-enterprise-success" aria-hidden="true" />
        </div>
      ))}
    </div>
  )
}

function StripCode() {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <span className="h-1.5 w-10 shrink-0 bg-enterprise-indigo/70" />
        <span className="h-1.5 w-16 shrink-0 bg-enterprise-border-strong" />
        <span className="h-1.5 w-7 shrink-0 bg-enterprise-indigo/70" />
        <span className="h-1.5 w-24 shrink-0 bg-enterprise-border-strong" />
        <span className="h-1.5 w-5 shrink-0 bg-enterprise-border" />
      </div>
      <div className="flex items-center gap-1 opacity-60">
        <span className="h-1.5 w-6 shrink-0 bg-enterprise-indigo/70" />
        <span className="h-1.5 w-20 shrink-0 bg-enterprise-border-strong" />
        <span className="h-1.5 w-12 shrink-0 bg-enterprise-border" />
      </div>
    </div>
  )
}

function StripColdStart() {
  return (
    <div className="flex w-full items-center gap-1">
      <span className="h-1.5 min-w-0 flex-1 bg-enterprise-border" />
      <span className="h-1.5 w-4 shrink-0 bg-enterprise-danger/80" />
      <span className="h-1.5 w-8 shrink-0 bg-enterprise-indigo" />
      <span className="h-1.5 w-12 shrink-0 bg-enterprise-success/80" />
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-success" />
    </div>
  )
}

function StripGpuPick() {
  return (
    <div className="flex w-full items-end gap-1.5">
      <span className="h-3 w-8 bg-enterprise-border-strong" />
      <span className="h-5 w-8 bg-enterprise-border-strong" />
      <span className="h-4 w-8 bg-enterprise-border" />
      <span className="h-6 w-8 bg-enterprise-indigo" />
      <span className="ml-1 h-1.5 min-w-0 flex-1 bg-enterprise-border" />
    </div>
  )
}

// 小瓦片序号 → 该格主张的微缩证物组件
const TILE_STRIPS: Record<string, () => ReactNode> = {
  '01': StripDetect,
  '04': StripCode,
  '05': StripColdStart,
  '06': StripGpuPick,
}

// Hero 复制按钮与 CTA 段共用的同一条命令 —— 单一来源，避免两处漂移；
// 缺 host 与鉴权头就不可运行，所以都写全。model 是部署名（gateway 契约），
// host 取 openapi.yaml servers 的线上单 host。
const CURL_SNIPPET =
  `curl https://togence.com/v1/chat/completions \\\n` +
  `  -H "Authorization: Bearer sk-..." -H "Content-Type: application/json" \\\n` +
  `  -d '{"model":"my-deployment","messages":[{"role":"user","content":"hi"}]}'`

function HeroDeployment({ onCopyEndpoint }: { onCopyEndpoint?: () => void }) {
  const { t } = useTranslation()
  const [cycleIdx, setCycleIdx] = useState(0)
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(false)
  const [wakeSec, setWakeSec] = useState(DEMO_WAKE_FROM)
  const [prefersReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  const cycle = DEMO_CYCLES[cycleIdx % DEMO_CYCLES.length]!
  const phases = cyclePhases(cycle)
  const phase = phases[Math.min(step, phases.length - 1)]!
  const done = step >= phases.length - 1
  const stateLabel = humanStateLabel(phase.state, { t, domain: cycle.domain }).label
  // 步进点按 lifecycle flow 走；cold_starting 不在 flow 里（aux 态）→ 全部点亮、
  // 末点改脉冲（部署已在，正在唤醒），与徽章的「正在唤醒」同一叙事。
  const flowIdx = cycle.flow.indexOf(phase.state)
  const wakingDots = flowIdx === -1
  const waking = phase.state === 'cold_starting'

  useEffect(() => {
    if (prefersReduced) {
      setCycleIdx(0)
      setStep(cyclePhases(DEMO_CYCLES[0]!).length - 1)
      return
    }
    setCycleIdx(0)
    setStep(0)
    setPaused(false)
  }, [prefersReduced])

  useEffect(() => {
    if (prefersReduced || paused) return
    const id = window.setTimeout(() => {
      if (step < phases.length - 1) {
        setStep(step + 1)
      } else {
        setStep(0)
        setCycleIdx((c) => c + 1)
      }
    }, done ? DEMO_HOLD_MS : (phase.holdMs ?? DEMO_STEP_MS))
    return () => window.clearTimeout(id)
  }, [step, phases.length, done, paused, prefersReduced, phase.holdMs])

  // 唤醒读秒 —— 把 Retry-After: 5 演成可数的倒计时；暂停时随 effect 清掉，恢复即重走
  useEffect(() => {
    if (!waking || prefersReduced || paused) return
    let s = DEMO_WAKE_FROM
    setWakeSec(s)
    const id = window.setInterval(() => {
      s -= 1
      setWakeSec(Math.max(s, 1))
      if (s <= 1) window.clearInterval(id)
    }, DEMO_WAKE_TICK_MS)
    return () => window.clearInterval(id)
  }, [waking, prefersReduced, paused])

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
          <span key={phase.state} className={`ml-auto inline-flex items-center ${done ? 'landing-stamp' : ''}`}>
            <Badge variant={stateBadge(phase.state, cycle.domain)} className="font-mono text-xs">{stateLabel}</Badge>
          </span>
        </div>

        {/* 极简步进：圆点 + 连接线 —— 点数即 lifecycle 步数（aux 态全亮脉冲），当前状态由徽章表达 */}
        <div className="mt-4 flex items-center gap-1.5">
          {cycle.flow.map((s, i) => {
            const reached = wakingDots || i <= flowIdx
            const isLast = i === cycle.flow.length - 1
            const active = (wakingDots ? isLast : i === flowIdx) && !done
            return (
              <Fragment key={s}>
                {i > 0 ? <span className={`h-px min-w-2 flex-1 transition-colors duration-500 ${reached ? 'bg-enterprise-indigo' : 'bg-enterprise-border'}`} /> : null}
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300 ${reached ? (isLast && !wakingDots ? 'bg-enterprise-success' : 'bg-enterprise-indigo') : 'bg-enterprise-border'} ${active ? 'landing-status-pulse' : ''}`} />
              </Fragment>
            )
          })}
        </div>

        <p className="mt-4 font-mono text-xs text-enterprise-muted">{t(`landing.hero.demo.${cycle.specsKey}`)}</p>

        {/* 结果块 —— 按剧本相位亮行（请求 → 503 唤醒 → 200）；固定高避免布局跳动 */}
        <div className="mt-3 flex h-[76px] flex-col justify-center border-t border-enterprise-border pt-3 font-mono text-xs">
          {phase.lines ? (
            <div key={step} className="landing-fade-in">
              {phase.lines.map((row, i) => (
                <div key={row.key} className={`${row.cls} ${i > 0 ? 'mt-1' : ''}`}>
                  {row.sec ? t(`landing.hero.demo.${row.key}`, { sec: wakeSec }) : t(`landing.hero.demo.${row.key}`)}
                </div>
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

// 图纸定位角标 — indigo L 形四角 + 入场"画"上去一次后静止（corner-in 以各角为原点 scale，
// .landing-corner CSS 现成，reduce-motion 全局定格）。
// 用法：放进 relative 容器，作为最后一个子元素压在内容上。与 AuthSplitLayout 的 LifecycleStrip 同款。
function CornerMarks() {
  return (
    <>
      <span className="landing-corner landing-corner--tl left-0 top-0 border-l border-t" aria-hidden="true" />
      <span className="landing-corner landing-corner--tr right-0 top-0 border-r border-t" aria-hidden="true" />
      <span className="landing-corner landing-corner--bl bottom-0 left-0 border-b border-l" aria-hidden="true" />
      <span className="landing-corner landing-corner--br bottom-0 right-0 border-b border-r" aria-hidden="true" />
    </>
  )
}

// 格子群滚动进场容器 — 与章节头 reveal 同一 IO 机制（一次性 .landing-head-in），
// 滚到视口才错落亮起；替换 mount-based 的 landing-stagger（首屏以下的网格不再空放动画）。
function RevealGrid({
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
function ScrollProgress() {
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

// 右缘分节导航轨 — 图纸图号 01–08 竖排刻度（xl+ 显示）：滚动高亮当前节、点击锚跳。
// 同样独立成组件，高亮重渲染不外溢；anchor 原生跳转吃全局 scroll-behavior: smooth
// （reduced-motion 时全局规则已降级为瞬时）。
function SectionRail({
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
            className={`h-px transition-all duration-200 ${active === s.id ? 'w-5 bg-enterprise-indigo' : 'w-2.5 bg-enterprise-dim group-hover:bg-enterprise-subtle'}`}
          />
          <span
            className={`font-mono text-[10px] tabular-nums leading-none transition-colors ${active === s.id ? 'text-enterprise-indigo' : 'text-enterprise-subtle group-hover:text-enterprise-text'}`}
          >
            {s.index}
          </span>
        </a>
      ))}
    </nav>
  )
}

// CTA 代码卡的模拟 SSE 响应 — 页面里唯一"数据面"动态：hero 演示是控制面生命周期，
// 这里逐 token 打出一条补全回复 + 闪烁光标 + tok/s 读数，播完停 3.8s 再循环。
// 纯装饰（aria-hidden，卡内 curl 命令才是内容）；reduced-motion 直接给全文不动画。
function CtaStream({ reply }: { reply: string }) {
  const [prefersReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [chars, setChars] = useState(() => (prefersReduced ? reply.length : 0))
  const streaming = chars < reply.length
  useEffect(() => {
    if (prefersReduced) return
    let timer: number | undefined
    let i = 0
    const tick = () => {
      // 步长 1–2 不均匀推进，读作 token 而非打字机
      i = Math.min(i + (i % 4 === 0 ? 2 : 1), reply.length)
      setChars(i)
      if (i < reply.length) {
        timer = window.setTimeout(tick, 50 + Math.random() * 110)
      } else {
        timer = window.setTimeout(() => {
          i = 0
          setChars(0)
          timer = window.setTimeout(tick, 700)
        }, 3800)
      }
    }
    timer = window.setTimeout(tick, 1000)
    return () => {
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [reply, prefersReduced])
  return (
    <div className="border-t border-enterprise-border px-4 py-3 font-mono text-xs" aria-hidden="true">
      <div className="flex items-center gap-2 text-enterprise-subtle">
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${streaming ? 'bg-enterprise-success landing-status-pulse' : 'bg-enterprise-dim'}`} />
        <span>200 · text/event-stream</span>
        <span className="ml-auto tabular-nums">{streaming ? `${38 + (chars % 17)} tok/s` : 'done'}</span>
      </div>
      <p className="mt-2 min-h-[1.5rem] leading-6 text-enterprise-text">
        {reply.slice(0, chars)}
        <span aria-hidden="true" className={`ml-0.5 inline-block ${streaming ? 'landing-cursor text-enterprise-indigo' : 'text-enterprise-dim'}`}>▌</span>
      </p>
    </div>
  )
}

// 章节头统一式：胶囊 eyebrow + 大标题(Source Serif 4+CJK 配对) + subtitle，全章节居中或左对齐。
function SectionHeader({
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
      <h2
        id={titleId}
        className={`mt-3 font-serif font-semibold leading-tight tracking-tight text-enterprise-text text-balance ${titleClassName ?? (centered ? 'text-3xl sm:text-5xl' : 'text-3xl sm:text-4xl')}`}
      >
        {title}
      </h2>
      {subtitle ? (
        <p className={`mt-3 text-sm leading-7 sm:text-base ${centered ? 'mx-auto max-w-[56ch] text-enterprise-muted' : 'text-enterprise-muted'}`}>
          {subtitle}
        </p>
      ) : null}
    </div>
  )
}

// 社会证明 — 授权引述（空置管道）：客户授权后逐条填入，空数组 = 引述块不渲染。
// 目标配比 B×2 + C×1，各杀一条 B 类买家残余疑虑（计费坑 / 效果验收 / 合规兜底）；
// 交付工作室保持匿名——客户关系是其商业机密，匿名本身是符合行业现实的信号。
type ProofItem = { quoteKey: string; authorKey: string; roleKey: string; metricKey: string }
const PROOF_ITEMS: ReadonlyArray<ProofItem> = []

// 对比表 — 三列（公共 MaaS / 自己租卡 / Togence）。✓/✕ 按事实标注：
// 公共 MaaS 在免运维上是对的（✓），数据边界与验收上是短的；不单向抹黑。
type CompareCellKind = 'good' | 'bad'
const COMPARE_ROWS: ReadonlyArray<{ labelKey: string; cells: ReadonlyArray<{ kind: CompareCellKind; key: string }> }> = [
  {
    labelKey: 'rowData',
    cells: [
      { kind: 'bad', key: 'cellDM' },
      { kind: 'good', key: 'cellDS' },
      { kind: 'good', key: 'cellDT' },
    ],
  },
  {
    labelKey: 'rowIdle',
    cells: [
      { kind: 'good', key: 'cellIM' },
      { kind: 'bad', key: 'cellIS' },
      { kind: 'good', key: 'cellIT' },
    ],
  },
  {
    labelKey: 'rowOps',
    cells: [
      { kind: 'good', key: 'cellOM' },
      { kind: 'bad', key: 'cellOS' },
      { kind: 'good', key: 'cellOT' },
    ],
  },
  {
    labelKey: 'rowAccept',
    cells: [
      { kind: 'bad', key: 'cellAM' },
      { kind: 'bad', key: 'cellAS' },
      { kind: 'good', key: 'cellAT' },
    ],
  },
]

// 使用方式四步 — 流程词汇与控制台一致（上传/版本 → 检测/选型 → 部署/调用 → 训练/评测）。
const HOW_STEPS: ReadonlyArray<{ icon: LucideIcon; titleKey: string; descKey: string }> = [
  { icon: Upload, titleKey: 's1Title', descKey: 's1Desc' },
  { icon: ScanSearch, titleKey: 's2Title', descKey: 's2Desc' },
  { icon: Rocket, titleKey: 's3Title', descKey: 's3Desc' },
  { icon: GraduationCap, titleKey: 's4Title', descKey: 's4Desc' },
]

// 交付段 bullets 图标 — 按项目计费 / 验收证据 / 发票结算 / 私有化许可。
const DELIVERY_BULLETS: ReadonlyArray<{ icon: LucideIcon; key: string }> = [
  { icon: Wallet, key: 'b1' },
  { icon: FileCheck2, key: 'b2' },
  { icon: Receipt, key: 'b3' },
  { icon: Server, key: 'b4' },
]

export function Landing() {
  const { t, i18n } = useTranslation()
  const { user, refresh } = useAuth()
  const [terminalCopied, setTerminalCopied] = useState(false)
  const [ctaCopied, setCtaCopied] = useState(false)
  const [wechatCopied, setWechatCopied] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const [contactOpen, setContactOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [tier, setTier] = useState<'day' | 'week' | 'month' | 'quarter'>('day')
  // 图纸标题栏 REV 位 — 构建身份（SOURCE_COMMIT 经 vite define 注入），dev 回退字面量
  const buildId = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev'
  // hero 十字准星 — 引用直写，不走 state（mousemove 每帧触发，state 化会整页重渲染）
  const heroRef = useRef<HTMLElement | null>(null)
  const crossRef = useRef<HTMLDivElement | null>(null)
  const coordRef = useRef<HTMLSpanElement | null>(null)
  const onHeroMouseMove = (e: React.MouseEvent) => {
    const host = heroRef.current
    const cross = crossRef.current
    if (!host || !cross) return
    const r = host.getBoundingClientRect()
    const x = Math.round(e.clientX - r.left)
    const y = Math.round(e.clientY - r.top)
    cross.style.opacity = '1'
    cross.style.setProperty('--cx', `${x}px`)
    cross.style.setProperty('--cy', `${y}px`)
    if (coordRef.current) {
      coordRef.current.textContent = `X ${String(x).padStart(4, '0')} · Y ${String(y).padStart(4, '0')}`
    }
  }
  const onHeroMouseLeave = () => {
    if (crossRef.current) crossRef.current.style.opacity = '0'
  }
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

  const FEATURES: ReadonlyArray<Feature> = useMemo(
    () => [
      { n: '01', title: t('landing.features.01.title'), desc: t('landing.features.01.desc'), icon: Database },
      { n: '04', title: t('landing.features.04.title'), desc: t('landing.features.04.desc'), icon: Code2 },
      { n: '05', title: t('landing.features.05.title'), desc: t('landing.features.05.desc'), icon: Zap },
      { n: '06', title: t('landing.features.06.title'), desc: t('landing.features.06.desc'), icon: SlidersHorizontal },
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

  const wechatId = String(t('landing.contact.wechatId'))

  // CTA 规格条 — 只放页面其他位置已出现过的平台事实（冷启动/模型/私有化/发票/可携带），
  // 静态不滚动；aria-hidden，纯装饰。
  const ctaFacts = [
    t('landing.coldStart'),
    t('landing.supportedModels'),
    t('landing.delivery.comp1'),
    t('landing.delivery.comp3'),
    t('landing.trust.sub'),
  ]

  // 分节导航轨数据 — 图号与各 SectionHeader 的 index 一一对应（01–08）
  const railSections = useMemo(
    () => [
      { id: 'proof', index: '01', label: String(t('landing.proof.title')) },
      { id: 'how', index: '02', label: String(t('landing.how.title')) },
      { id: 'features', index: '03', label: String(t('landing.features.title')) },
      { id: 'compare', index: '04', label: String(t('landing.compare.title')) },
      { id: 'pricing', index: '05', label: String(t('landing.pricing.title')) },
      { id: 'delivery', index: '06', label: String(t('landing.delivery.title')) },
      { id: 'faq', index: '07', label: String(t('landing.faq.title')) },
      { id: 'cta', index: '08', label: String(t('landing.cta.title')) },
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

  const handleCtaCopy = async () => {
    try {
      await navigator.clipboard.writeText(CURL_SNIPPET)
      setCtaCopied(true)
      window.setTimeout(() => setCtaCopied(false), 2000)
    } catch {
      setCtaCopied(false)
    }
  }

  const handleWechatCopy = async () => {
    try {
      await navigator.clipboard.writeText(wechatId)
      setWechatCopied(true)
      window.setTimeout(() => setWechatCopied(false), 2000)
    } catch {
      setWechatCopied(false)
    }
  }

  // 导航收敛：5 个入口（产品/价格/企业/文档/联系），对比与问答由滚动与页脚承接。
  const NAV_LINKS: ReadonlyArray<{ href: string; label: string; external?: boolean }> = [
    { href: '#features', label: t('landing.nav.features') },
    { href: '#pricing', label: t('landing.nav.pricing') },
    { href: '#delivery', label: t('landing.nav.delivery') },
    { href: '/openapi.yaml', label: t('landing.nav.apiSpec'), external: true },
  ]

  const primaryBtn =
    'landing-lift inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'
  const secondaryBtn =
    'inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text backdrop-blur hover:border-enterprise-border-strong hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
  // 全页格子统一「完整边框卡 + shadow-hairline 微影 + hover 亮框」— 微影与 hero/CTA 演示卡同款
  // （1px 描边 + 2px 投影，图纸语言内唯一许可的立体感来源），不再混用开口发丝格
  // hover 按 DESIGN.md 高程公式给双信号：边框加深一档 + 面纸提亮一档（bg-raised）
  const cardCls =
    'min-w-0 rounded-none border border-enterprise-border bg-enterprise-surface shadow-hairline transition-colors duration-150 hover:border-enterprise-border-strong hover:bg-enterprise-raised'

  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-enterprise-bg text-enterprise-text antialiased">
      <div className="mx-auto max-w-[1200px] border-x border-enterprise-border bg-enterprise-bg">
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

        <header className="landing-nav flex h-16 min-w-0 items-center justify-between gap-4 border-b border-enterprise-border px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="flex min-w-0 items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
              <span className="flex min-w-0 items-center gap-2.5 text-xs tracking-wide text-enterprise-text">
                <Logo className="h-9 w-auto sm:h-10" /> <span className="hidden text-enterprise-muted sm:inline">{t('landing.brand.enterprise')}</span>
              </span>
            </Link>
          </div>
          <nav className="flex items-center gap-1 sm:gap-2" aria-label={t('landing.nav.mainNav')}>
            {NAV_LINKS.map((l) =>
              l.external ? (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer" className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{l.label}</a>
              ) : (
                <a key={l.href} href={l.href} className="hidden px-2 py-1 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:inline-flex">{l.label}</a>
              ),
            )}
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
          {/* 滚动进度线 — 贴 nav 底边，8 个分节的长页给个“读到哪了” */}
          <ScrollProgress />
        </header>
        {mobileNavOpen ? (
          <nav id="mobile-nav" aria-label={t('landing.nav.mobileNav')} className="border-b border-enterprise-border bg-enterprise-bg sm:hidden">
            <div className="flex flex-col py-1">
              {NAV_LINKS.map((l) =>
                l.external ? (
                  <a key={l.href} href={l.href} target="_blank" rel="noreferrer" onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{l.label}</a>
                ) : (
                  <a key={l.href} href={l.href} onClick={() => setMobileNavOpen(false)} className="px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset">{l.label}</a>
                ),
              )}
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

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section
          id="hero"
          ref={heroRef}
          onMouseMove={onHeroMouseMove}
          onMouseLeave={onHeroMouseLeave}
          className="relative isolate grid items-start gap-8 border-b border-enterprise-border px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1fr)_480px] lg:gap-6 lg:py-28"
        >
          {/* 制图坐标纸 — 全页唯一底纸的 hero 变体（landing-paper + 扫入/渐隐修饰）；在 StreamAmbience 之下 */}
          <div className="landing-paper landing-hero-grid landing-grid-reveal" aria-hidden="true" />
          <StreamAmbience />
          <div className="min-w-0 max-w-[720px]">
            <div className="inline-flex items-center gap-1.5 rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs text-enterprise-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" /> {t('landing.hero.topBadge')}
            </div>
            <h1
              className="mt-6 font-serif font-extrabold leading-[1.0] tracking-[-0.03em] text-enterprise-text landing-grid-reveal [overflow-wrap:anywhere]"
              style={{ fontSize: 'clamp(38px, 9vw, 72px)' }}
            >
              {/* 不刷遮 stream 底色——彗星 z:-1 真在文字之下后，bg 反而成了
                  比字形宽的隐形遮挡带；字隙间露出彗尾正是想要的效果。
                  第二行 indigo 渐变（strong → ink 三元组），亮端随主题。 */}
              <span style={{ fontSize: 'clamp(48px, 12vw, 72px)' }}>{t('landing.hero.title1')}</span>
              <br />
              <span className="bg-gradient-to-r from-enterprise-strong via-enterprise-indigo to-[rgb(var(--enterprise-indigo-ink))] bg-clip-text text-transparent">{t('landing.hero.title2')}</span>
            </h1>
            <p className="mt-4 max-w-[60ch] text-base leading-7 text-enterprise-muted" style={{ fontFamily: HEAD_FONT }}>
              {t('landing.hero.subtitle')}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className={primaryBtn}>
                {t('landing.hero.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </Link>
              <button type="button" onClick={() => setDemoOpen(true)} className={secondaryBtn}>
                {t('landing.hero.watchDemo')}
              </button>
            </div>
            {/* 项目咨询文字链 — 与 #cta 的微信入口同一个 ContactModal */}
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="mt-3 inline-flex font-mono text-sm text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('landing.hero.projectInquiry')}
            </button>

            <div className="mt-8 flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs text-enterprise-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" /> {t('landing.hero.authBadges.0')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-muted" aria-hidden="true" /> {t('landing.hero.authBadges.1')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-muted" aria-hidden="true" /> {t('landing.hero.authBadges.2')}</span>
            </div>
          </div>

          <div className="min-w-0 lg:block">
            <div className="relative overflow-hidden rounded-none border border-enterprise-border bg-enterprise-surface shadow-hairline landing-grid-reveal landing-keep-dark text-white">
              <div className="relative flex h-8 items-center gap-1.5 border-b border-enterprise-border px-3">
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="ml-auto font-mono text-xs text-enterprise-subtle" aria-hidden="true">console</span>
              </div>
              <div className="relative p-4">
                <HeroDeployment onCopyEndpoint={handleTerminalCopy} />
              </div>
              <CornerMarks />
              {/* 全页唯一一处遥测线 — 卡底数据流扫过（landing-data-bar CSS 现成） */}
              <div className="landing-data-bar absolute inset-x-0 bottom-0" aria-hidden="true" />
            </div>
            {terminalCopied ? (
              <p className="mt-2 font-mono text-xs text-enterprise-success landing-fade-in" role="status">{t('landing.hero.copied')}</p>
            ) : (
              <p className="mt-2 font-mono text-xs tracking-wide text-enterprise-muted" aria-hidden="true">{t('landing.hero.demoHint')}</p>
            )}
          </div>
          {/* 十字准星 — 桌面端鼠标跟随的测量线 + 坐标读数（事件直写 --cx/--cy，见 onHeroMouseMove） */}
          <div ref={crossRef} className="landing-crosshair hidden lg:block" aria-hidden="true">
            <span ref={coordRef} className="landing-crosshair-tag" />
          </div>
        </section>

        {/* ── 证明位：证物 + 复算路径（无客户阶段）──
            唯一主张「可复算」：平台自产证物 ×3 + 三条自验路径；客户带/引述是空置
            管道（CUSTOMERS/PROOF_ITEMS 非空才渲染），有授权那天版面自动长回来 */}
        <section id="proof" aria-labelledby="proof-title" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.proof.eyebrow'))}
              index="01"
              title={String(t('landing.proof.title'))}
              subtitle={String(t('landing.proof.subtitle'))}
              align="left"
              titleId="proof-title"
            />
          </div>
          {CUSTOMERS.length > 0 ? (
            /* 客户带 — 授权署名后自动出现：居中词标瓦片 + 行业子标签，同类买家
                2 秒完成身份匹配——眯眼读出的是一排行业，不是一排名字 */
            <div className="mt-10 px-4 sm:px-6">
              <p className="font-mono text-[10px] uppercase tracking-widest text-enterprise-subtle">{t('landing.proof.customersLabel')}</p>
              <RevealGrid className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {CUSTOMERS.map((c) => (
                  <div key={c.name} className={cardCls + ' flex h-20 flex-col items-center justify-center gap-1.5 px-2 text-center'}>
                    <span className="text-base font-semibold tracking-wide text-enterprise-text sm:text-lg" style={{ fontFamily: HEAD_FONT }}>{c.name}</span>
                    <span className="font-mono text-xs text-enterprise-subtle">{c.vertical}</span>
                  </div>
                ))}
              </RevealGrid>
            </div>
          ) : null}
          {/* 证物 ×3 — 账单/评测/时间轴，平台自身输出的格式样本；账单与评测已标「示例」 */}
          <div className="mt-10 px-4 sm:px-6">
            <RevealGrid role="img" ariaLabel={String(t('landing.proof.artifactsAria'))} className="grid gap-3 sm:grid-cols-3">
              {ARTIFACTS.map((a) => (
                <div key={a.cap} className={cardCls + ' flex flex-col gap-2 p-4'}>
                  <p className="flex items-center font-mono text-[10px] uppercase tracking-wide text-enterprise-subtle">
                    {t(`landing.proof.${a.cap}`)}
                    {/* 遮编号条 — 读作「已脱敏」的票据编号位，三张产物卡通用 */}
                    <span className="ml-auto h-1.5 w-10 bg-enterprise-border-strong" aria-hidden="true" />
                  </p>
                  {a.lines.map((l, i) => (
                    <p key={l} className={`font-mono text-xs leading-5 ${i === a.lines.length - 1 ? 'text-enterprise-indigo' : 'text-enterprise-text'}`}>{t(`landing.proof.${l}`)}</p>
                  ))}
                </div>
              ))}
            </RevealGrid>
          </div>
          {/* 自己验 — 复算路径条：把论证权交给读者本人（锚点 → hero 演示 / CTA curl） */}
          <div className="mt-3 px-4 sm:px-6">
            <div className={cardCls + ' flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 font-mono text-xs text-enterprise-muted'}>
              <span className="font-medium text-enterprise-text">{t('landing.proof.verifyLabel')}</span>
              <a href="#hero" className="text-enterprise-indigo underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.proof.verifyDemo')}</a>
              <a href="#cta" className="text-enterprise-indigo underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.proof.verifyCurl')}</a>
              <span>{t('landing.proof.verifyExport')}</span>
            </div>
          </div>
          {PROOF_ITEMS.length > 0 ? (
            /* 引述 — 授权后自动出现：作者与客户带交叉引用，各一句、各杀一条疑虑 */
            <div className="mt-3 px-4 sm:px-6">
              <RevealGrid className="grid gap-3 lg:grid-cols-3">
                {PROOF_ITEMS.map((p) => (
                  <figure key={p.quoteKey} className={cardCls + ' flex flex-col p-6'}>
                    <blockquote className="text-base leading-7 text-enterprise-text">“{t(`landing.proof.${p.quoteKey}`)}”</blockquote>
                    <figcaption className="mt-4 flex flex-wrap items-center gap-2 font-mono text-xs text-enterprise-muted">
                      <span className="font-medium text-enterprise-text">{t(`landing.proof.${p.authorKey}`)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t(`landing.proof.${p.roleKey}`)}</span>
                      <span className="ml-auto text-enterprise-indigo">{t(`landing.proof.${p.metricKey}`)}</span>
                    </figcaption>
                  </figure>
                ))}
              </RevealGrid>
            </div>
          ) : null}
        </section>

        {/* ── 使用方式：四步 ──────────────────────────────────────────── */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.how.eyebrow'))}
              index="02"
              title={String(t('landing.how.title'))}
              subtitle={String(t('landing.how.subtitle'))}
              titleId="how-title"
            />
          </div>
          {/* 链条布局 — 卡片间显式箭头表达"一条链"（标题的同一句视觉话），桌面 → 竖排 ↓；
              边框卡与相邻 proof/features 的发丝格区分开，打破通铺网格的连续感 */}
          <RevealGrid className="mt-16 flex flex-col gap-3 px-4 sm:px-6 lg:flex-row lg:items-stretch lg:gap-0">
            {HOW_STEPS.map((s, i) => {
              const Icon = s.icon
              return (
                <Fragment key={s.titleKey}>
                  <div className={`${cardCls} min-w-0 flex-1 p-6`}>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs tabular-nums text-enterprise-indigo">{String(i + 1).padStart(2, '0')}</span>
                    </div>
                    <h3 className="mt-4 font-serif text-lg leading-tight tracking-tight text-enterprise-text">{t(`landing.how.${s.titleKey}`)}</h3>
                    <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t(`landing.how.${s.descKey}`)}</p>
                  </div>
                  {i < HOW_STEPS.length - 1 ? (
                    <div aria-hidden="true" className="flex items-center justify-center px-1 text-enterprise-indigo lg:px-2">
                      <span className="landing-chev hidden text-lg leading-none lg:inline">→</span>
                      <span className="text-lg leading-none lg:hidden">↓</span>
                    </div>
                  ) : null}
                </Fragment>
              )
            })}
          </RevealGrid>
        </section>

        {/* ── 功能（bento：两大真实 UI 瓦片 + 四小瓦片）─────────────────
            环境层：制图坐标纸（landing-paper，底纸规则的唯一纹理，暗浅同纸） */}
        <section id="features" aria-labelledby="features-title" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
          <div className="landing-paper" aria-hidden="true" />
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.features.eyebrow'))}
              index="03"
              title={String(t('landing.features.title'))}
              subtitle={String(t('landing.features.subtitle'))}
              titleId="features-title"
            />
          </div>
          <RevealGrid className="mt-16 grid gap-6 px-4 sm:px-6 lg:grid-cols-2">
            {/* 大瓦片 A — features.02「自动选对配置」：卡型 × 相对成本条（相对宽度 ∝ 目录单价） */}
            <div className={cardCls + ' p-6 sm:p-8'}>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-serif text-2xl leading-tight tracking-tight text-enterprise-text">{t('landing.features.02.title')}</h3>
                {/* 序号与小瓦片同款 — 对应 i18n 键 landing.features.02 */}
                <span className="font-mono text-xs tabular-nums text-enterprise-indigo">02</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t('landing.features.02.desc')}</p>
              <div className="mt-6 rounded-control border border-enterprise-border bg-enterprise-bg p-4">
                <div className="flex items-center justify-between text-xs text-enterprise-subtle">
                  <span className="font-medium">{t('landing.bento.gpuCaption')}</span>
                  <span className="font-mono">sizing/plan · {t('landing.bento.demoNote')}</span>
                </div>
                <div className="mt-3 flex flex-col gap-2.5">
                  {GPU_TIERS.map((g) => (
                    <div key={g.id} className="flex items-center gap-3">
                      <span className={`w-20 shrink-0 font-mono text-xs ${g.valuePick ? 'font-semibold text-enterprise-text' : 'text-enterprise-muted'}`}>{g.id}</span>
                      <span className="h-1.5 min-w-0 flex-1 overflow-hidden bg-enterprise-surface-raised">
                        <span className={`block h-full ${g.valuePick ? 'bg-enterprise-success' : 'bg-enterprise-indigo'}`} style={{ width: `${g.bar}%` }} />
                      </span>
                      {g.valuePick ? (
                        <span className="shrink-0 border border-enterprise-indigo px-2 py-0.5 font-mono text-xs text-enterprise-indigo">{t('landing.bento.gpuValueBadge')}</span>
                      ) : (
                        <span className="w-12 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                  ))}
                  {/* 基准轴 — 四条共用一个相对成本标尺（目录价归一化）；带端刻度的轴线是
                      制图语法的尺寸标注，标尺唯一、数字不落在图上（价格下单前可预览） */}
                  <div className="mt-1 flex items-center gap-3" aria-hidden="true">
                    <span className="w-20 shrink-0" />
                    <span className="flex min-w-0 flex-1 items-center">
                      <span className="h-2 w-px bg-enterprise-border-strong" />
                      <span className="h-px min-w-0 flex-1 bg-enterprise-border" />
                      <span className="h-2 w-px bg-enterprise-border-strong" />
                    </span>
                    <span className="w-12 shrink-0" />
                  </div>
                </div>
              </div>
            </div>
            {/* 大瓦片 B — features.03「训练完就是新版本」：v1 → v2 差异（数字与 hero 演示同源） */}
            <div className={cardCls + ' flex flex-col p-6 sm:p-8'}>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-serif text-2xl leading-tight tracking-tight text-enterprise-text">{t('landing.features.03.title')}</h3>
                {/* 序号与小瓦片同款 — 对应 i18n 键 landing.features.03 */}
                <span className="font-mono text-xs tabular-nums text-enterprise-indigo">03</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t('landing.features.03.desc')}</p>
              <div className="mt-6 flex flex-1 flex-col justify-center gap-2 rounded-control border border-enterprise-border bg-enterprise-bg p-4">
                {/* 模拟数据标注 — 与 A 卡 sizing/plan 行同一 i18n 键（landing.bento.demoNote） */}
                <div className="text-right font-mono text-xs text-enterprise-subtle">{t('landing.bento.demoNote')}</div>
                {VERSION_ROWS.map((v, i) => (
                  <Fragment key={v.label}>
                    {i > 0 ? (
                      <div className="flex items-center gap-2 pl-1 text-xs text-enterprise-subtle" aria-hidden="true">
                        <span className="landing-chev">↓</span>
                        <span>{t('landing.bento.versionArrow')}</span>
                      </div>
                    ) : null}
                    <div className={`rounded-control border p-3 ${v.current ? 'border-enterprise-indigo bg-enterprise-indigo/10' : 'border-enterprise-border'}`}>
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className={v.current ? 'font-semibold text-enterprise-text' : 'text-enterprise-muted'}>{v.label}</span>
                        <span className={v.current ? 'text-enterprise-text' : 'text-enterprise-subtle'}>{t('landing.hero.demo.trainLine1')} {v.loss}</span>
                      </div>
                      {v.current ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="border border-enterprise-indigo px-2 py-0.5 font-mono text-xs text-enterprise-indigo">{t('landing.bento.v2Badge')}</span>
                          <span className="text-xs text-enterprise-muted">{t('landing.bento.v2Note')}</span>
                        </div>
                      ) : null}
                    </div>
                  </Fragment>
                ))}
              </div>
            </div>
          </RevealGrid>
          {/* 小瓦片四格 — 通铺发丝格，hover 亮格，indigo mono 序号（FEATURES 数组 = features.01/04/05/06，加上方大瓦片的 02/03，六项全部渲染） */}
          <RevealGrid className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => {
            const Icon = f.icon
            const Strip = TILE_STRIPS[f.n]
            return (
              <div key={f.n} className={cardCls + ' group flex flex-col p-6'}>
                <div className="flex items-center justify-between">
                  {Icon ? (
                    <span className="inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  ) : <span aria-hidden="true" />}
                  <span className="font-mono text-xs tabular-nums text-enterprise-indigo">{f.n}</span>
                </div>
                <h3 className="mt-4 font-serif text-lg leading-tight tracking-tight text-enterprise-text">{f.title}</h3>
                <p className="mb-5 mt-2 text-sm leading-6 text-enterprise-muted">{f.desc}</p>
                {/* 数据切片 — 该格主张的微缩证物（见 TILE_STRIPS），坐在剖面线带上 */}
                <div aria-hidden="true" className="landing-redact -mx-6 -mb-6 mt-auto flex h-14 items-center border-t border-enterprise-border px-5">
                  {Strip ? <Strip /> : null}
                </div>
              </div>
            )
          })}
          </RevealGrid>
        </section>

        {/* ── 对比：三列表（公共 MaaS / 自己租卡 / Togence）────────────── */}
        <section id="compare" aria-labelledby="compare-title" className="scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.compare.eyebrow'))}
              index="04"
              title={String(t('landing.compare.title'))}
              subtitle={String(t('landing.compare.subtitle'))}
              align="left"
              titleId="compare-title"
            />
          </div>
          <div className="table-wrap mt-16 px-4 sm:px-6">
            {/* 外框由格子自己画：左/上/下灰框，Togence 列整列 indigo 框（含上下沿封口）并独占右缘 ——
                不再叠容器 border，避免右缘双线；行 hover 提亮 */}
            <div className="min-w-[760px] overflow-hidden rounded-none bg-enterprise-surface">
              <div className="grid grid-cols-[150px_1fr_1fr_1.3fr] border-b border-enterprise-border bg-enterprise-surface-raised">
                <div className="border-l border-t border-enterprise-border px-4 py-3" aria-hidden="true" />
                <div className="border-l border-t border-enterprise-border px-4 py-3 text-sm font-medium text-enterprise-muted">{t('landing.compare.colMaaS')}</div>
                <div className="border-l border-t border-enterprise-border px-4 py-3 text-sm font-medium text-enterprise-muted">{t('landing.compare.colSelf')}</div>
                <div className="flex items-center gap-2 border-x border-t border-enterprise-indigo bg-enterprise-indigo/10 px-4 py-3 text-sm font-semibold text-enterprise-text">
                  {t('landing.compare.colTogence')}
                  <span className="bg-enterprise-indigo px-2 py-0.5 font-mono text-xs font-medium text-white">{t('landing.pricing.recommended')}</span>
                </div>
              </div>
              {COMPARE_ROWS.map((row, rowIdx) => (
                <div
                  key={row.labelKey}
                  className="grid grid-cols-[150px_1fr_1fr_1.3fr] transition-colors duration-150 hover:bg-enterprise-raised"
                >
                  <div className="border-b border-l border-enterprise-border px-4 py-4 text-xs font-medium leading-5 text-enterprise-subtle">{t(`landing.compare.${row.labelKey}`)}</div>
                  {row.cells.map((cell, i) => (
                    <div
                      key={cell.key}
                      className={`flex items-start gap-2 px-4 py-4 text-sm leading-6 ${
                        i === 2
                          ? `border-x border-enterprise-indigo bg-enterprise-indigo/10 text-enterprise-text ${
                              rowIdx === COMPARE_ROWS.length - 1 ? 'border-b' : 'border-b border-b-enterprise-border'
                            }`
                          : 'border-b border-l border-enterprise-border text-enterprise-muted'
                      }`}
                    >
                      {cell.kind === 'good' ? (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-enterprise-success" aria-label="✓" />
                      ) : (
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-enterprise-danger" aria-label="✕" />
                      )}
                      <span className="min-w-0">{t(`landing.compare.${cell.key}`)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── 价格：两张自足卡 — ADR-0041 双轨（目录按 token | 专属端点包时）──────── */}
        <section id="pricing" aria-labelledby="pricing-title" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
          <div className="landing-paper" aria-hidden="true" />
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.pricing.pricingTitle'))}
              index="05"
              title={String(t('landing.pricing.title'))}
              subtitle={String(t('landing.pricing.subtitle'))}
              titleId="pricing-title"
            />
          </div>
          <div className="mt-16 px-4 sm:px-6">
            {/* 两张自足卡 — ADR-0041 双轨定价，一轨一卡：卡1 Track A 调用目录模型
                （按 token 计费，目录成员即热集，冷启动不出现在调用路径上）；卡2 Track B
                专属端点（包天/周/月/季全包，期内常驻保温）。按卡时计费的 metered 已被
                ADR-0041 降级为内部成本单位，不再作为售卖单位上价格页。桌面 lg 两列
                并排，移动端纵向堆叠；条款各随其卡（tierNote 进端点卡内），giftNote
                仍是两卡下方的平台级条款。实心 indigo 顶标与主 CTA 只给卡1
                （Track A 是获客线，hero 主推，每屏一个的原则）。 */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* 卡1 调用目录模型 */}
              <div className={cardCls + ' relative p-6'}>
                <span className="absolute -top-3 left-8 bg-enterprise-indigo px-3 py-1 font-mono text-xs font-medium text-white">{t('landing.pricing.scenarioTokens')}</span>
                <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.pricing.tokens')}</p>
                <div className="mt-2 flex flex-wrap items-baseline gap-2">
                  <span className="text-4xl font-semibold tabular-nums tracking-tight text-enterprise-text" style={{ fontFamily: HEAD_FONT }}>{t('landing.pricing.tokensPrice')}</span>
                </div>
                <p className="mt-3 text-base leading-7 text-enterprise-muted">{t('landing.pricing.tokensDesc')}</p>
                <Link to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className={`${primaryBtn} mt-8 w-full`}>
                  {t('landing.pricing.tokensCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </Link>
                {/* 模型价目表（PLACEHOLDER，必须替换）：输入/输出/上下文三列渲染占位值，
                    分价与窗口就位后回填 —— 替换点见文件头 MODEL_PRICE_ROWS 注释 */}
                <div className="mt-6 overflow-hidden rounded-control border border-enterprise-border bg-enterprise-bg" role="table" aria-label={String(t('landing.pricing.tokens'))}>
                  <div role="row" className="grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-px bg-enterprise-border font-mono text-xs">
                    <div role="columnheader" className="bg-enterprise-surface-raised px-2 py-1.5 text-enterprise-subtle">{t('landing.pricing.priceCol.model')}</div>
                    <div role="columnheader" className="bg-enterprise-surface-raised px-2 py-1.5 text-enterprise-subtle">{t('landing.pricing.priceCol.input')}</div>
                    <div role="columnheader" className="bg-enterprise-surface-raised px-2 py-1.5 text-enterprise-subtle">{t('landing.pricing.priceCol.output')}</div>
                    <div role="columnheader" className="bg-enterprise-surface-raised px-2 py-1.5 text-enterprise-subtle">{t('landing.pricing.priceCol.context')}</div>
                  </div>
                  {MODEL_PRICE_ROWS.map((name) => (
                    <div role="row" key={name} className="grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-px border-t border-enterprise-border bg-enterprise-border font-mono text-xs">
                      <div role="cell" className="bg-enterprise-bg px-2 py-1.5 text-enterprise-muted">{name}</div>
                      <div role="cell" className="bg-enterprise-bg px-2 py-1.5 text-enterprise-subtle">{t('landing.pricing.priceTbd')}</div>
                      <div role="cell" className="bg-enterprise-bg px-2 py-1.5 text-enterprise-subtle">{t('landing.pricing.priceTbd')}</div>
                      <div role="cell" className="bg-enterprise-bg px-2 py-1.5 text-enterprise-subtle">{t('landing.pricing.priceTbd')}</div>
                    </div>
                  ))}
                </div>
                <p className="mt-2 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.priceTableNote')}</p>
              </div>

              {/* 卡2 专属端点 — tierNote 随卡内（此前在卡外下方统一渲染） */}
              <div className={cardCls + ' relative p-6'}>
                <span className="absolute -top-3 left-8 border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs font-medium text-enterprise-muted">{t('landing.pricing.scenarioReserved')}</span>
                <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.pricing.reserved')}</p>
                {/* 时长档 segmented control — 单一价格展示，包季带「单价最低」；包天时隐藏 tierDesc */}
                <div className="mt-4 grid grid-cols-4 gap-1 rounded-control border border-enterprise-border bg-enterprise-bg p-1" role="tablist" aria-label={String(t('landing.pricing.tierCaption'))}>
                  {(['day', 'week', 'month', 'quarter'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="tab"
                      aria-selected={tier === k}
                      onClick={() => setTier(k)}
                      className={`rounded-control px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:text-sm ${tier === k ? 'bg-enterprise-indigo text-white' : 'text-enterprise-muted hover:text-enterprise-text'}`}
                    >
                      {t(`landing.pricing.tier.${k}`)}
                    </button>
                  ))}
                </div>
                <div className="mt-6 flex flex-wrap items-baseline gap-3">
                  <span className="text-4xl font-semibold tabular-nums tracking-tight text-enterprise-text" style={{ fontFamily: HEAD_FONT }}>{t(`landing.pricing.tierPrice.${tier}`)}</span>
                  {tier !== 'day' ? (
                    <span className="text-sm text-enterprise-muted">{t(`landing.pricing.tierDesc.${tier}`)}</span>
                  ) : null}
                  {tier === 'quarter' ? (
                    <span className="border border-enterprise-indigo px-2 py-0.5 font-mono text-xs text-enterprise-indigo">{t('landing.pricing.quarterBadge')}</span>
                  ) : null}
                </div>
                <p className="mt-3 text-base leading-7 text-enterprise-muted">{t('landing.pricing.reservedDesc')}</p>
                <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.tierNote')}</p>
                <Link to={user ? '/deployments/new' : '/register'} onClick={onSignupCta} className={`${secondaryBtn} mt-8 w-full`}>
                  {t('landing.pricing.reservedCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </Link>
              </div>
            </div>

            {/* 赠送细则只在这一处（另一处为公告栏兜底文案）—— 平台级条款，两卡共用 */}
            <p className="mx-auto mt-6 max-w-[64ch] text-center font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.giftNote')}</p>
          </div>
        </section>

        {/* ── 企业 / 私有化（交付团队）：要点 + 微信直连（含占位二维码）── */}
        <section id="delivery" aria-labelledby="delivery-title" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
          <div className="px-4 sm:px-6">
            <SectionHeader
              eyebrow={String(t('landing.delivery.eyebrow'))}
              index="06"
              title={String(t('landing.delivery.title'))}
              subtitle={String(t('landing.delivery.subtitle'))}
              align="left"
              titleId="delivery-title"
            />
          </div>
          <div className="mt-16 grid gap-6 px-4 sm:px-6 lg:grid-cols-2">
            <div className={cardCls + ' p-6 sm:p-8'}>
              <ul className="flex flex-col gap-5">
                {DELIVERY_BULLETS.map((b) => {
                  const Icon = b.icon
                  return (
                    <li key={b.key} className="flex items-start gap-3">
                      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 text-sm leading-6 text-enterprise-text sm:text-base sm:leading-7">{t(`landing.delivery.${b.key}`)}</span>
                    </li>
                  )
                })}
              </ul>
              {/* 合规徽章行 — comp1/comp3 为既有能力；comp2（等保）为占位，见 PLACEHOLDER 区 */}
              <div className="mt-8 flex flex-wrap gap-2 border-t border-enterprise-border pt-6">
                {(['comp1', 'comp2', 'comp3'] as const).map((k) => (
                  <span key={k} className="inline-flex items-center gap-1.5 border border-enterprise-border bg-enterprise-bg px-3 py-1 font-mono text-xs text-enterprise-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-enterprise-indigo" aria-hidden="true" />
                    {t(`landing.delivery.${k}`)}
                  </span>
                ))}
              </div>
              {/* 数据边界口径脚注 — 托管与私有化的流量差异一行说清，细则指向 FAQ 第 2 条 */}
              <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.delivery.boundaryNote')}</p>
            </div>
            <div className={cardCls + ' flex flex-col p-6 sm:p-8'}>
              <h3 className="font-serif text-2xl leading-tight tracking-tight text-enterprise-text">{t('landing.delivery.cardTitle')}</h3>
              <p className="mt-2 text-sm leading-6 text-enterprise-muted sm:text-base sm:leading-7">{t('landing.delivery.cardDesc')}</p>
              <div className="mt-6 flex flex-1 items-center gap-5 rounded-control border border-enterprise-border bg-enterprise-bg p-4">
                {/* 二维码占位（PLACEHOLDER）：真实 QR 素材到位后替换为 <img> */}
                <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center gap-1 border border-dashed border-enterprise-border text-enterprise-subtle" aria-label={String(t('landing.delivery.qrCaption'))} role="img">
                  <QrCode className="h-10 w-10" aria-hidden="true" />
                  <span className="text-xs font-medium">QR</span>
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-enterprise-subtle">{t('landing.contact.wechatLabel')} · {t('landing.delivery.qrCaption')}</p>
                  <p className="mt-1 select-all font-mono text-lg font-semibold tracking-wide text-enterprise-text">{wechatId}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleWechatCopy}
                      className="inline-flex items-center gap-1.5 rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1.5 text-xs font-medium text-enterprise-text hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      {wechatCopied ? t('landing.contact.copied') : t('landing.contact.copy')}
                    </button>
                    {/* 该卡主操作 — 实心 pill（对齐 header 注册按钮的层级） */}
                    <button
                      type="button"
                      onClick={() => setContactOpen(true)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('landing.delivery.cta')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ：左标题+联系（4 列） / 右手风琴（8 列）；坐标纸底 ── */}
        <section id="faq" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24" aria-labelledby="faq-title">
          <div className="landing-paper" aria-hidden="true" />
          <div className="grid gap-10 px-4 sm:px-6 lg:grid-cols-[4fr_8fr] lg:gap-6">
            <div>
              <SectionHeader
                eyebrow={String(t('landing.faq.eyebrow'))}
              index="07"
                title={String(t('landing.faq.title'))}
                subtitle={String(t('landing.faq.subtitle'))}
                align="left"
                titleId="faq-title"
              />
              <p className="mt-6 text-sm font-medium text-enterprise-text">{t('landing.faq.contactTitle')}</p>
              <button type="button" onClick={() => setContactOpen(true)} className={`${secondaryBtn} mt-3`}>
                {t('landing.faq.contactCta')}
              </button>
            </div>
            <div className="divide-y divide-enterprise-border rounded-none border border-enterprise-border bg-enterprise-surface">
              {FAQS.map((f, i) => {
                const open = openFaq === i
                return (
                  <div key={f.q}>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`faq-${i}`}
                      onClick={() => setOpenFaq(open ? null : i)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset"
                    >
                      <span className="text-sm font-medium leading-6 text-enterprise-text sm:text-base">{f.q}</span>
                      <ChevronDown className={`h-4 w-4 shrink-0 text-enterprise-subtle transition-transform duration-150 ${open ? 'rotate-180 text-enterprise-text' : ''}`} />
                    </button>
                    <div id={`faq-${i}`} hidden={!open} className={open ? 'landing-fade-in whitespace-pre-line px-5 pb-5 text-sm leading-7 text-enterprise-muted' : 'hidden'}>
                      {f.a}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ── 终章 CTA：完整 curl 独立代码卡（可复制）；实底带收尾 —— 纸/实交替的终节，
            与 faq 的纸分界，避免两张纸连成一片 ── */}
        <section id="cta" aria-labelledby="cta-title" className="relative isolate border-b border-enterprise-border px-4 py-16 sm:px-6 sm:py-24">
          <TickerTape items={ctaFacts} />
          <div className="mx-auto max-w-[760px] text-center">
            <SectionHeader
              eyebrow={String(t('landing.cta.hosted'))}
              index="08"
              title={String(t('landing.cta.title'))}
              subtitle={String(t('landing.cta.subtitle'))}
              tone="accent"
              titleId="cta-title"
              titleClassName="mx-auto mt-3 max-w-[22ch] text-3xl font-semibold leading-none tracking-tight text-enterprise-text sm:text-5xl"
            />
            <div className="landing-keep-dark relative mx-auto mt-16 max-w-[720px] overflow-hidden rounded-none border border-enterprise-border bg-enterprise-surface text-left shadow-hairline">
              <div className="flex h-10 items-center gap-1.5 border-b border-enterprise-border px-4">
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
                <span className="ml-auto font-mono text-xs text-enterprise-subtle" aria-hidden="true">curl</span>
                <button
                  type="button"
                  onClick={handleCtaCopy}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1 text-xs font-medium text-enterprise-text hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {ctaCopied ? t('landing.hero.copied') : t('landing.hero.copyCommand')}
                </button>
              </div>
              <pre className="max-h-56 overflow-auto px-4 py-4 text-left font-mono text-xs leading-6 text-enterprise-text">{CURL_SNIPPET}</pre>
              {/* 模拟 SSE 响应流 — 命令下面的“跑起来”的样子；占位回复文案见 landing.cta.streamReply */}
              <CtaStream reply={String(t('landing.cta.streamReply'))} />
              <CornerMarks />
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className={primaryBtn}>
                {t('landing.cta.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </Link>
              <button type="button" onClick={() => setContactOpen(true)} className={secondaryBtn}>
                {t('landing.cta.bookDemo')}
              </button>
            </div>
          </div>
        </section>

        {/* ── 页脚：品牌 + 四栏 + 备案底条 ───────────────────────────── */}
        <footer className="border-t border-enterprise-border">
          <div className="grid gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
            <div className="min-w-0">
              <span className="flex items-center gap-2.5 text-xs tracking-wide text-enterprise-text">
                <Logo className="h-9 w-auto" /> <span className="text-enterprise-muted">{t('landing.brand.enterprise')}</span>
              </span>
              <p className="mt-3 max-w-[40ch] text-sm leading-6 text-enterprise-muted">{t('landing.footer.tagline')}</p>
            </div>
            {([
              { titleKey: 'colProduct', items: [
                { label: t('landing.nav.features'), href: '#features' },
                { label: t('landing.nav.pricing'), href: '#pricing' },
                { label: t('landing.nav.compare'), href: '#compare' },
                { label: t('landing.nav.delivery'), href: '#delivery' },
              ] },
              { titleKey: 'colResources', items: [
                { label: t('landing.nav.apiSpec'), href: '/openapi.yaml', external: true },
                { label: t('landing.hero.watchDemo'), action: 'demo' as const },
                { label: t('landing.nav.register'), href: '/register' },
              ] },
              { titleKey: 'colCompany', items: [
                { label: t('landing.nav.contact'), action: 'contact' as const },
                { label: t('landing.footer.goDashboard'), href: '/dashboard' },
              ] },
              { titleKey: 'colLegal', items: [
                { label: t('landing.footer.terms'), href: '/terms' },
                { label: t('landing.footer.privacy'), href: '/privacy' },
              ] },
            ]).map((group) => (
              <nav key={group.titleKey} aria-label={String(t(`landing.footer.${group.titleKey}`))}>
                <h4 className="text-sm font-semibold text-enterprise-text">{t(`landing.footer.${group.titleKey}`)}</h4>
                <ul className="mt-3 flex flex-col gap-2 font-mono text-xs">
                  {group.items.map((item) => (
                    <li key={item.label}>
                      {'action' in item && item.action === 'demo' ? (
                        <button type="button" onClick={() => setDemoOpen(true)} className="text-left text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{item.label}</button>
                      ) : 'action' in item && item.action === 'contact' ? (
                        <button type="button" onClick={() => setContactOpen(true)} className="text-left text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{item.label}</button>
                      ) : 'external' in item && item.external ? (
                        <a href={item.href} target="_blank" rel="noreferrer" className="text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{item.label}</a>
                      ) : (
                        <Link to={item.href!} className="text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{item.label}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
          {/* 图纸标题栏（title block）— 工程图右下角的签名格：TITLE / BUILD / SHEET / LEGAL，
              发丝格分格，原备案底条收进 LEGAL 格（链接一项不少）。标签是图纸家具，
              两语言统一 EN mono；© 与备案值仍走 i18n。 */}
          <div className="grid grid-cols-2 gap-px border-t border-enterprise-border bg-enterprise-border font-mono text-xs leading-5 lg:grid-cols-4">
            <div className="min-w-0 bg-enterprise-bg px-4 py-3">
              <p aria-hidden="true" className="text-[10px] uppercase tracking-widest text-enterprise-subtle">TITLE</p>
              <p className="mt-1 truncate text-enterprise-text">Togence Console</p>
            </div>
            <div className="min-w-0 bg-enterprise-bg px-4 py-3">
              <p aria-hidden="true" className="text-[10px] uppercase tracking-widest text-enterprise-subtle">BUILD</p>
              <p className="mt-1 truncate text-enterprise-text">{buildId}</p>
            </div>
            <div className="min-w-0 bg-enterprise-bg px-4 py-3">
              <p aria-hidden="true" className="text-[10px] uppercase tracking-widest text-enterprise-subtle">SHEET</p>
              <p className="mt-1 text-enterprise-text">01 / 01</p>
            </div>
            <div className="min-w-0 bg-enterprise-bg px-4 py-3">
              <p aria-hidden="true" className="text-[10px] uppercase tracking-widest text-enterprise-subtle">LEGAL</p>
              <p className="mt-1 text-enterprise-text">{t('landing.footer.copy')}</p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-enterprise-subtle">
                <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.icp')}</a>
                <a href="http://www.beian.gov.cn/portal/registerSystemInfo?recordcode=51015602002020" target="_blank" rel="noreferrer" className="hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">{t('landing.footer.gongan')}</a>
              </div>
            </div>
          </div>
        </footer>
      </div>
      {/* 全页装置 — 纸纹 overlay（z-20，nav/rail 之下）、图纸注册角标（视口下缘两角，
          lg+ 显示；上缘由 sticky nav 的底边线充当图纸顶规尺）、右缘分节导航轨 */}
      <div className="landing-grain" aria-hidden="true" />
      <div aria-hidden="true" className="pointer-events-none fixed bottom-2 left-2 z-30 hidden h-3.5 w-3.5 border-b border-l border-enterprise-border-strong lg:block print:hidden" />
      <div aria-hidden="true" className="pointer-events-none fixed bottom-2 right-2 z-30 hidden h-3.5 w-3.5 border-b border-r border-enterprise-border-strong lg:block print:hidden" />
      <SectionRail sections={railSections} navLabel={String(t('landing.nav.sectionRail'))} />
      <DemoVideoModal
        open={demoOpen}
        onClose={() => setDemoOpen(false)}
        lang={(i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'}
      />
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
    </div>
  )
}
