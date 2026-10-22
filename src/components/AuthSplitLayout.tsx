import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { prefersReducedMotion } from '@/lib/motion'

// 部署生命周期演示环 — 状态名与 src/lib/states.ts 一致（不含 failed）
const LIFECYCLE_DEMO = [
  { state: 'creating', holdMs: 700 },
  { state: 'provisioning', holdMs: 1200 },
  { state: 'loading', holdMs: 900 },
  { state: 'ready', holdMs: 1800 },
  { state: 'idle', holdMs: 1000 },
  { state: 'scaling_down', holdMs: 900 },
  { state: 'scaled_to_zero', holdMs: 1500 },
  { state: 'cold_starting', holdMs: 1200 },
  { state: 'ready', holdMs: 2000 },
] as const

const IN_FLIGHT = new Set(['creating', 'provisioning', 'loading', 'scaling_down', 'cold_starting'])

/**
 * AuthSplitLayout — 登录/注册共享的左右分屏外壳。
 * ≥lg：左侧固定黑品牌栏（蓝图网格氛围 + 一句主张 + 生命周期推进条），右侧表单卡片。
 * <lg：只渲染表单栏（与旧版居中卡片一致）。文案全部复用 landing.* locale key。
 * 页面与表单卡片均跟随主题（浅色 = Paper Blueprint 纸面，深色 = Enterprise Black）。
 */
export function AuthSplitLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()

  return (
    <div className="flex min-h-screen bg-enterprise-bg">
      {/* 品牌栏 — 桌面端独占；氛围重于信息，视觉重心留给表单 */}
      <aside
        className="hidden min-h-screen w-1/2 flex-col overflow-y-auto border-r border-enterprise-border bg-enterprise-raised lg:flex"
        style={{
          backgroundImage:
            'linear-gradient(color-mix(in srgb, var(--enterprise-text) 3%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--enterprise-text) 3%, transparent) 1px, transparent 1px), linear-gradient(color-mix(in srgb, var(--enterprise-text) 7%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--enterprise-text) 7%, transparent) 1px, transparent 1px)',
          backgroundSize: '48px 48px, 48px 48px, 192px 192px, 192px 192px',
        }}
      >
        <div className="landing-data-bar shrink-0" aria-hidden="true" />
        <div className="flex flex-1 flex-col px-10 pb-10 pt-8 xl:px-14">
          {/* 品牌头 */}
          <Link
            to="/"
            className="flex items-center gap-3 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg motion-reduce:transition-none"
          >
            {/* Logo 就是品牌名 —— 旁挂的文字副本（`landing.brand.enterprise`）随落地页
                重写一并删掉：同一句话在四个文件里各有一份副本，改品牌名要改四处。 */}
            <span className="flex items-center gap-2.5 font-mono text-xs tracking-wide text-enterprise-text">
              <Logo className="h-10 w-auto" />
            </span>
          </Link>

          {/* 主张 — 居中，一句说完 */}
          <div className="flex flex-1 flex-col justify-center">
            <div className="landing-fade-in">
              <h1
                className="font-semibold leading-[1.05] tracking-[-0.03em] text-enterprise-text text-balance [overflow-wrap:anywhere]"
                style={{ fontFamily: 'Geist, "Public Sans", system-ui, sans-serif', fontSize: 'clamp(30px, 2.8vw, 42px)' }}
              >
                {t('landing.hero.title1')}
                <br />
                <span className="text-enterprise-indigo">{t('landing.hero.title2')}</span>
              </h1>
              <p className="mt-4 max-w-[48ch] text-balance text-sm leading-7 text-enterprise-muted" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
                {t('landing.hero.subtitle')}
              </p>
            </div>
          </div>

          {/* 底部 — 生命周期推进条 + 一行徽章 */}
          <div className="mt-10 space-y-4">
            <LifecycleStrip />
            <div className="flex flex-wrap gap-x-4 gap-y-2 font-mono text-xs text-enterprise-muted">
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" /> {t('landing.hero.authBadges.0')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-muted" aria-hidden="true" /> {t('landing.hero.authBadges.1')}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-enterprise-muted" aria-hidden="true" /> {t('landing.hero.authBadges.2')}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* 表单栏 — 顶部控件条 + 原有居中卡片；pane 用 surface 让卡片在浅色下浮起 */}
      <main className="flex min-h-screen flex-1 flex-col bg-enterprise-surface">
        <div className="flex items-center justify-end gap-2 px-4 pt-4 sm:px-6 sm:pt-5">
          <LanguageSwitch compact />
          <ThemeToggle compact />
        </div>
        <div className="flex flex-1 items-center justify-center p-4">
          {children}
        </div>
      </main>
    </div>
  )
}

/** LifecycleStrip — 部署状态机推进演示：creating → ready → idle → scaled_to_zero → cold_starting → ready 循环。
 *  fill 用 scaleX transform（不碰布局）；reduce-motion 定格在 ready。 */
function LifecycleStrip() {
  const [step, setStep] = useState(0)
  const reduced = prefersReducedMotion()

  useEffect(() => {
    // Reduced motion freezes the strip on `ready`: no timer to run.
    if (reduced) return
    const id = window.setTimeout(
      () => setStep((s) => (s + 1) % LIFECYCLE_DEMO.length),
      LIFECYCLE_DEMO[step]?.holdMs ?? 1000,
    )
    return () => window.clearTimeout(id)
  }, [step, reduced])

  // Reduced motion shows the frozen step; the timer never advances it.
  const shown = reduced ? 3 : step
  const current = LIFECYCLE_DEMO[shown] ?? LIFECYCLE_DEMO[0]
  const isReady = current.state === 'ready'
  const inFlight = IN_FLIGHT.has(current.state)
  const progress = (shown + 1) / LIFECYCLE_DEMO.length

  return (
    <div className="relative border border-enterprise-border bg-enterprise-bg p-4" aria-hidden="true">
      <span className="landing-corner left-0 top-0 border-l border-t" aria-hidden="true" />
      <span className="landing-corner right-0 top-0 border-r border-t" aria-hidden="true" />
      <span className="landing-corner bottom-0 left-0 border-b border-l" aria-hidden="true" />
      <span className="landing-corner bottom-0 right-0 border-b border-r" aria-hidden="true" />

      <div className="flex items-center justify-between font-mono text-xs leading-5">
        <span className="text-enterprise-muted">deploy/my-qwen-7b</span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isReady
                ? 'bg-enterprise-success'
                : inFlight
                  ? 'bg-enterprise-indigo landing-status-pulse'
                  : 'bg-enterprise-muted'
            }`}
          />
          <span className={isReady ? 'text-enterprise-success' : inFlight ? 'text-enterprise-text' : 'text-enterprise-muted'}>
            {current.state}
          </span>
        </span>
      </div>

      <div className="mt-3 h-px w-full bg-enterprise-border">
        <div
          className="h-full origin-left bg-enterprise-indigo transition-transform duration-slow ease-motion-default motion-reduce:transition-none"
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>
    </div>
  )
}
