// Hero 区 — 左侧主张 + 右栏一张闭环动画（ClosedLoopFigure）。
// 首屏只有一个可点动作：主 CTA（`usePrimaryCta` 的分叉，匿名 /register / 已登录深链
// /deployments?new=1）。原来的「演示卡」「观看演示」「直接找我们聊 →」都已撤掉：
// 前两者是全页第二视觉重心 / 第二个动作，后者读起来像身份宣告。观看演示留在页脚资源列，
// 微信入口归块 05 的项目制那一支。撤掉第三个 CTA 之前，390 下主 CTA 的
// getBoundingClientRect().top 是 −259px（滚出首屏）。

import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { StreamAmbience } from '@/components/StreamAmbience'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import { publicStartingPrices } from '@/lib/publicRateCard'
import { HEAD_FONT } from './content'
import { LocalClock } from './chrome'
import { ClosedLoopFigure } from '@/components/ClosedLoopFigure'
import { primaryBtn, closedCtaBtn, usePrimaryCta, blueprintLabel } from './shared'
// hero 十字准星 — 引用直写，不走 state（mousemove 每帧触发，state 化会整页重渲染）
export function HeroSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const cta = usePrimaryCta()
  // 起价 —— 平台自己生成的发布费率卡里最便宜的两个窗（真源：后端
  // `scripts/public-rate-card.ts`）。页面里没有价格字面量，改价只改后端真源一处。
  const starting = publicStartingPrices()
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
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
      className="relative isolate grid items-start gap-8 border-b border-enterprise-border px-4 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[minmax(0,1fr)_52%] lg:items-center lg:gap-6 lg:pt-28"
    >
      {/* 制图坐标纸 — 全页唯一底纸的 hero 变体（landing-paper + 扫入/渐隐修饰）；在 StreamAmbience 之下 */}
      <div className="landing-paper landing-hero-grid landing-grid-reveal" aria-hidden="true" />
      <StreamAmbience />
      {/* 左列五件套（徽章/题/副题/CTA/咨询链）挂载错落上浮 — .landing-hero-stagger。
          2026-10-23：lg 起整列在右栏高度里**上下居中**（用户要的是垂直居中，
          往下走一点）—— 右栏那张闭环动画 557 高，左列只有 ~460，贴着顶排会让
          首屏左半边浮在角上；`lg:items-center` 让两列中线对齐，标题下移约 48px。
          水平方向仍是左对齐（那是全页的排版规则，别动）。 */}
      <div className="landing-hero-stagger min-w-0 max-w-[720px]">
        <h1
          className="landing-hero-title font-serif font-bold leading-[1.06] tracking-[-0.03em] text-enterprise-text [overflow-wrap:anywhere]"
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

        {/* 首屏唯一可点动作 —— 匿名 /register，已登录深链 /deployments?new=1
            （`usePrimaryCta` 与块 04 / 块 05 共用的同一根分叉，见 shared.tsx 的理由）。
            「观看演示」与「接项目」两个旧 CTA 撤掉：前者让首屏有三个可点目标，390 下
            主 CTA 掉到 top = −259px（§3.3）；后者读起来像身份宣告。观看演示降级到
            页脚资源列（落地即走），微信入口归块 05 的项目制那一支。 */}
        <div className="mt-8">
          {!cta.closed ? (
            <PublicLink to={cta.to} onClick={cta.onClick} className={primaryBtn}>
              {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          ) : (
            <span aria-disabled="true" className={closedCtaBtn}>{t('landing.closedCta')}</span>
          )}
        </div>
        {/* 起价行 — 与块 04 的价目表同一口径（价格真源是平台生成的发布费率卡
            `src/lib/publicRateCard.generated.ts`，改价只改后端真源一处），把「多少钱」
            提到首屏。公开面只给起价，承诺由控制台的报价给。 */}
        {starting ? (
          <p className="mt-4 font-mono text-xs text-enterprise-muted">
            {t('landing.hero.priceFrom', { day: yuan(starting.day / 100), month: yuan(starting.month / 100) })}
          </p>
        ) : null}
      </div>

      {/* 右栏 —— 闭环动画（ClosedLoopFigure）：一个版本包沿训练 → 评测 → 部署走一圈，
          线上只留 3 个数，这 3 个数再飞回训练口，成为下一轮的训练输入。
          画的是「东西怎么在你手里转起来」这条机制本身，不是机柜间 ——
          机柜间只会说「我们有硬件」，而那是每家都有的说法。
          装饰只在 lg+ 出现：移动端右栏是叠在 CTA 与起价行下面的，图抢不动注意力
          也换不来东西，纯占垂直空间。 */}
      <ClosedLoopFigure />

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
        {/* 390 摘掉整格：副标题是 h1 之外首屏唯一还能承载一句主张的文本位，徽章的信息
            增量最低——三枚的内容在块 01（主权）与块 02（兼容面/组织隔离）都能找到。
            sm 起恢复：宽屏上首屏底部有余量，且横屏手机上这行仍可见。 */}
        <div className="hidden min-w-0 flex-wrap items-center gap-x-4 gap-y-1.5 bg-enterprise-bg px-4 py-2.5 sm:flex">
          <span aria-hidden="true" className={blueprintLabel}>NOTES</span>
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
