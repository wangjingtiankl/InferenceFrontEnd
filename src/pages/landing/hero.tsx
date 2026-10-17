// Hero 区 — 左侧主张 + 右栏一排机柜的等距线稿（IsoRack）。
// 原来的「演示卡」整块删掉了：形态没问题，问题是重量 —— 它是全页第二视觉重心，
// 和左边那句大标题抢。首屏现在只有一个信息：读主张，然后点。

import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StreamAmbience } from '@/components/StreamAmbience'
import { PublicLink } from '@/components/PublicLink'
import { AUTH_CLOSED } from '@/lib/constants'
import { HEAD_FONT } from './content'
import { LocalClock } from './chrome'
import { IsoRack } from './IsoRack'
import { primaryBtn, secondaryBtn, closedCtaBtn, useSignupCta, blueprintLabel } from './shared'
// hero 十字准星 — 引用直写，不走 state（mousemove 每帧触发，state 化会整页重渲染）
export function HeroSection({ onOpenDemo, onOpenContact }: { onOpenDemo: () => void; onOpenContact: () => void }) {
  const { t } = useTranslation()
  const { user, onSignupCta } = useSignupCta()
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
          className="landing-hero-title mt-6 font-serif font-bold leading-[1.06] tracking-[-0.03em] text-enterprise-text [overflow-wrap:anywhere]"
        >
          {/* 不刷遮 stream 底色——彗星 z:-1 真在文字之下后，bg 反而成了
              比字形宽的隐形遮挡带；字隙间露出彗尾正是想要的效果。
              第二行 indigo 渐变（strong → ink 三元组），亮端随主题。 */}
          <span className="landing-hero-title-lead">{t('landing.hero.title1')}</span>
          <br />
          <span className="bg-gradient-to-r from-[rgb(var(--enterprise-hero-grad-a))] via-[rgb(var(--enterprise-hero-grad-b))] to-[rgb(var(--enterprise-hero-grad-c))] bg-clip-text text-transparent">{t('landing.hero.title2')}</span>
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
        {/* 咨询文字链 — 与 #cta 的微信入口同一个 ContactModal。2026-10-17 改写：
            原文「接项目？按项目计费 →」是首屏第三动作，读起来像身份宣告
            （「这个产品是给接项目的人用的」），把只带语料来的读者挡在门外。
            改成纯入口，不预设任何身份 —— 与 #internal/#delivery 两段同调：
            那两段按处境写，读者自己认领，入口不该替他归类。 */}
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

      {/* 右栏 —— 机柜排 + ToR 的等距线稿（IsoRack，图形由 iso-glow 候选表生成，见 IsoRack.tsx）。
          原来的演示卡与单卡线稿都已撤掉：它们形态没问题，问题是重量 —— 480px 宽的深色块
          是全页第二视觉重心，和左边那句 72px 大标题抢。现在首屏只有一个信息：读主张，然后点。
          装饰只在 lg+ 出现：移动端右栏是叠在 CTA 与起价行下面的，线稿抢不动注意力
          也换不来东西，纯占垂直空间。 */}
      <IsoRack />

      {/* 图纸标题栏（hero 版）— 与页脚 TITLE/LEGAL 签名格同语言的标尺条，首尾呼应：
          LOCAL TIME 本机时钟（逐秒"此刻"锚点，纯本地事实不虚构指标）/ NOTES 徽章行
          （landing.hero.authBadges 数组，件数随文案增删）。原先还有一格 LIVE 镜像演示状态词 ——
          演示卡里的状态徽章就写着同一个词，同一事实出现两次，按 §1 规则删掉。标签是图纸家具
          （EN mono，aria-hidden 同页脚先例），值走 i18n。全宽拉通坐在 hero 底边框上，
          填掉首屏下部死区；grid-reveal 延迟擦入压轴。 */}
      <div className="landing-hero-reveal-ruler -mx-4 grid grid-cols-1 gap-px border-t border-enterprise-border bg-enterprise-border font-mono text-xs sm:-mx-6 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="flex min-w-0 items-center gap-2 bg-enterprise-bg px-4 py-2.5">
          <span aria-hidden="true" className={blueprintLabel}>LOCAL TIME</span>
          <span className="text-enterprise-text"><LocalClock /></span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 bg-enterprise-bg px-4 py-2.5">
          {/* 移动端标签独占一行（小标题），徽章自行 wrap 共享左缘 —— 不再顶到标签下方散点 */}
          <span aria-hidden="true" className={`w-full ${blueprintLabel} sm:w-auto`}>NOTES</span>
          {/* 徽章由 landing.hero.authBadges 数组驱动（件数随文案增删自动跟随；手写索引在 key
              消失时会把 key 路径本身渲染出来——i18next 未设 parseMissingKeyHandler，默认如此）。
              圆点分两档：首枚是这一行的主张位（accent），其余是同一行的旁证，收成 muted 不抢读。 */}
          {(t('landing.hero.authBadges', { returnObjects: true }) as unknown as string[]).map((label, i) => (
            <span key={label} className="inline-flex items-center gap-1.5 text-enterprise-muted">
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${i === 0 ? 'bg-enterprise-indigo' : 'bg-enterprise-muted'}`} aria-hidden="true" />
              {label}
            </span>
          ))}
        </div>
      </div>
      {/* 十字准星 — 桌面端鼠标跟随的测量线 + 坐标读数（事件直写 --cx/--cy，见 onHeroMouseMove） */}
      <div ref={crossRef} className="landing-crosshair hidden lg:block" aria-hidden="true">
        <span ref={coordRef} className="landing-crosshair-tag" />
      </div>
    </section>
  )
}
