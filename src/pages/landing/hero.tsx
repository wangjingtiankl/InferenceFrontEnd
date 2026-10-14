// Hero 区 — 左侧主张 + 右栏控制台生命周期演示卡（部署冷启动/训练/评测三轮
// 循环，状态词汇同 states.ts）。从 Landing.tsx 拆出（#37）。

import { Fragment, useEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Copy, Pause, Play, RotateCcw } from 'lucide-react'
import { Badge, humanStateLabel, stateBadge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { StreamAmbience } from '@/components/StreamAmbience'
import { PublicLink } from '@/components/PublicLink'
import { AUTH_CLOSED } from '@/lib/constants'
import { DEMO_CYCLES, cyclePhases, DEMO_STEP_MS, DEMO_HOLD_MS, DEMO_WAKE_FROM, DEMO_WAKE_TICK_MS } from './demo'
import { HEAD_FONT } from './content'
import { CornerMarks, LocalClock } from './chrome'
import { CURL_SNIPPET, primaryBtn, secondaryBtn, closedCtaBtn, useSignupCta } from './shared'

function HeroDeployment({ onCopyEndpoint, stateTagRef }: { onCopyEndpoint?: () => void; stateTagRef?: RefObject<HTMLSpanElement | null> }) {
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

  // LIVE 标尺格镜像当前状态词 — ref 直写（十字准星同模式），不触发 Landing 整页重渲染；
  // 空档仅挂载首帧，语言切换随 stateLabel 重算同步刷新
  useEffect(() => {
    if (stateTagRef?.current) stateTagRef.current.textContent = stateLabel
  }, [stateTagRef, stateLabel])

  const handleReplay = () => {
    setCycleIdx(0)
    setStep(0)
    setPaused(false)
  }

  const ghostBtn = 'inline-flex h-9 w-9 items-center justify-center text-enterprise-subtle transition-colors hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo sm:h-7 sm:w-7'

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

        {/* 结果块 —— 按剧本相位亮行（部署：请求/响应 → 503 唤醒 → 重试 200）；无 lines 的相位
            铺装饰骨架条，h-24 区永不留白（训练/评测前导相位同享）。固定高避免布局跳动。
            text-sm + h-24：整页最有说服力的证据行给足字号（评价采纳：payoff 块过小） */}
        <div className="mt-3 flex h-24 flex-col justify-center border-t border-enterprise-border pt-3 font-mono text-sm leading-6">
          {phase.lines ? (
            <div key={step} className="landing-fade-in">
              {phase.lines.map((row, i) => (
                <div key={row.key} className={`${row.cls} ${i > 0 ? 'mt-1' : ''}`}>
                  {row.sec ? t(`landing.hero.demo.${row.key}`, { sec: wakeSec }) : t(`landing.hero.demo.${row.key}`)}
                </div>
              ))}
            </div>
          ) : (
            <div>
              {/* 装饰性活动态 —— Skeleton 自带 aria-hidden + enterprise 底色，伴 pending 文案
                  （不新增文案）；脉冲由 primitive 的 motion-safe 管，reduced-motion 下静止 */}
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-3/5" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-2/5" />
              </div>
              <div className="mt-2 text-enterprise-subtle">{t(cycle.pendingKey)}</div>
            </div>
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



// hero 十字准星 — 引用直写，不走 state（mousemove 每帧触发，state 化会整页重渲染）
export function HeroSection({ onOpenDemo, onOpenContact }: { onOpenDemo: () => void; onOpenContact: () => void }) {
  const { t } = useTranslation()
  const { user, onSignupCta } = useSignupCta()
  const [terminalCopied, setTerminalCopied] = useState(false)
  const heroRef = useRef<HTMLElement | null>(null)
  const crossRef = useRef<HTMLDivElement | null>(null)
  const coordRef = useRef<HTMLSpanElement | null>(null)
  // 标尺条 LIVE 格的状态词镜像靶点 — 由 HeroDeployment 的 ref 直写填充（见其 effect）
  const liveStateRef = useRef<HTMLSpanElement | null>(null)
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
    // ── Hero ──
    <section
      id="hero"
      ref={heroRef}
      onMouseMove={onHeroMouseMove}
      onMouseLeave={onHeroMouseLeave}
      className="relative isolate grid items-start gap-8 border-b border-enterprise-border px-4 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[minmax(0,1fr)_480px] lg:gap-6 lg:pt-28"
    >
      {/* 制图坐标纸 — 全页唯一底纸的 hero 变体（landing-paper + 扫入/渐隐修饰）；在 StreamAmbience 之下 */}
      <div className="landing-paper landing-hero-grid landing-grid-reveal" aria-hidden="true" />
      <StreamAmbience />
      {/* 左列五件套（徽章/题/副题/CTA/咨询链）挂载错落上浮 — .landing-hero-stagger */}
      <div className="landing-hero-stagger min-w-0 max-w-[720px]">
        <div className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1 font-mono text-xs leading-5 text-enterprise-muted">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
          {/* 按 " · " 分段渲染 — 分隔点黏在前段尾部，换行不会把「·」甩到行首像串行符 */}
          {String(t('landing.hero.topBadge'))
            .split(' · ')
            .map((seg, i, arr) =>
              i < arr.length - 1 ? (
                <span key={seg} className="whitespace-nowrap">{seg} ·</span>
              ) : (
                <span key={seg} className="whitespace-nowrap">{seg}</span>
              ),
            )}
        </div>
        <h1
          className="mt-6 font-serif font-bold leading-[1.0] tracking-[-0.03em] text-enterprise-text [overflow-wrap:anywhere]"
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
          {user || !AUTH_CLOSED ? (
            <PublicLink to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className={primaryBtn}>
              {t('landing.hero.startUsing')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          ) : (
            <span aria-disabled="true" className={closedCtaBtn}>{t('landing.closedCta')}</span>
          )}
          <button type="button" onClick={() => onOpenDemo()} className={secondaryBtn}>
            {t('landing.hero.watchDemo')}
          </button>
        </div>
        {/* 项目咨询文字链 — 与 #cta 的微信入口同一个 ContactModal */}
        <button
          type="button"
          onClick={() => onOpenContact()}
          className="mt-3 inline-flex font-mono text-sm text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
        >
          {t('landing.hero.projectInquiry')}
        </button>
        {/* 起价行 — 与 pricing 段的 tierPrice 同一口径（24G 档），把「多少钱」提到首屏；
            值是文案不是组件，价格真源在 src/lib/reservedPackages.ts，pricing 段与本行不得各写一套 */}
        <p className="mt-6 font-mono text-xs text-enterprise-muted">{t('landing.hero.priceFrom')}</p>
      </div>

      <div className="min-w-0 lg:block">
        <div className="landing-hero-reveal-card relative overflow-hidden rounded-none border border-enterprise-border bg-enterprise-surface shadow-hairline landing-keep-dark text-white">
          <div className="relative flex h-8 items-center gap-1.5 border-b border-enterprise-border px-3">
            <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
            <span className="h-2.5 w-2.5 rounded-full bg-enterprise-border" aria-hidden="true" />
            <span className="ml-auto font-mono text-xs text-enterprise-subtle" aria-hidden="true">console</span>
          </div>
          <div className="relative p-4">
            <HeroDeployment onCopyEndpoint={handleTerminalCopy} stateTagRef={liveStateRef} />
          </div>
          <CornerMarks />
          {/* 全页唯一一处遥测线 — 卡底数据流扫过（landing-data-bar CSS 现成） */}
          <div className="landing-data-bar absolute inset-x-0 bottom-0" aria-hidden="true" />
        </div>
        {terminalCopied ? (
          <p className="mt-2 font-mono text-xs text-enterprise-success landing-fade-in" role="status">{t('landing.hero.copied')}</p>
        ) : null}
      </div>

      {/* 图纸标题栏（hero 版）— 与页脚 TITLE/BUILD/SHEET/LEGAL 同语言的标尺条，首尾呼应：
          LIVE 演示状态（脉冲点 + 原卡下提示行）/ LOCAL TIME 本机时钟（逐秒"此刻"锚点，
          纯本地事实不虚构指标）/ NOTES 信任主张（原左列信任行移入）。标签是图纸家具
          （EN mono，aria-hidden 同页脚先例），值走 i18n。全宽拉通坐在 hero 底边框上，
          填掉首屏下部死区；grid-reveal 延迟擦入压轴。 */}
      <div className="landing-hero-reveal-ruler -mx-4 grid grid-cols-1 gap-px border-t border-enterprise-border bg-enterprise-border font-mono text-xs sm:-mx-6 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-[auto_auto_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-2 bg-enterprise-bg px-4 py-2.5 lg:min-w-[11rem]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo landing-status-pulse" aria-hidden="true" />
          <span aria-hidden="true" className="text-[10px] uppercase tracking-widest text-enterprise-subtle">LIVE</span>
          {/* 值由 HeroDeployment 按 phase 直写当前状态词（humanStateLabel 同词汇）；aria-hidden：卡内徽章已承载同一信息 */}
          <span ref={liveStateRef} aria-hidden="true" className="truncate text-enterprise-text" />
        </div>
        <div className="flex min-w-0 items-center gap-2 bg-enterprise-bg px-4 py-2.5">
          <span aria-hidden="true" className="text-[10px] uppercase tracking-widest text-enterprise-subtle">LOCAL TIME</span>
          <span className="text-enterprise-text"><LocalClock /></span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 bg-enterprise-bg px-4 py-2.5 sm:col-span-2 lg:col-span-1">
          {/* 移动端标签独占一行（小标题），徽章自行 wrap 共享左缘 —— 不再顶到标签下方散点 */}
          <span aria-hidden="true" className="w-full text-[10px] uppercase tracking-widest text-enterprise-subtle sm:w-auto">NOTES</span>
          <span className="inline-flex items-center gap-1.5 text-enterprise-muted"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo" aria-hidden="true" />{t('landing.hero.authBadges.0')}</span>
          <span className="inline-flex items-center gap-1.5 text-enterprise-muted"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-muted" aria-hidden="true" />{t('landing.hero.authBadges.1')}</span>
          <span className="inline-flex items-center gap-1.5 text-enterprise-muted"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-muted" aria-hidden="true" />{t('landing.hero.authBadges.2')}</span>
          <span className="inline-flex items-center gap-1.5 text-enterprise-muted"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-muted" aria-hidden="true" />{t('landing.hero.authBadges.3')}</span>
          <span className="inline-flex items-center gap-1.5 text-enterprise-muted"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-border-strong" aria-hidden="true" />{t('landing.trust.sub')}</span>
        </div>
      </div>
      {/* 十字准星 — 桌面端鼠标跟随的测量线 + 坐标读数（事件直写 --cx/--cy，见 onHeroMouseMove） */}
      <div ref={crossRef} className="landing-crosshair hidden lg:block" aria-hidden="true">
        <span ref={coordRef} className="landing-crosshair-tag" />
      </div>
    </section>
  )
}
