// 跨 section 共享 — 卡面类、CTA 按钮类、主 CTA 分叉与注册归因回调，
// 以及 /calculator 的入口标记与滚动交接。从 Landing.tsx 拆出（#37）。
// 2026-10-18：块 02 的 curl 命令卡与它的 CURL_LINES / CURL_SNIPPET /
// CURL_ENDPOINT_LABEL 一并删除（命令是行业标配，证明不了本块的主张，详见
// docs/landing-copy.md 块 02 行）；命令的真源自此只在 src/pages/Docs.tsx。

import { useAuth } from '@/stores/auth'
import { markAcquisitionEntry } from '@/lib/acquisition'
import { AUTH_CLOSED } from '@/lib/constants'
import { reportFunnelStep, type FunnelStep } from '@/lib/report'
import { SK } from '@/lib/storageKeys'

// hover 按 DESIGN.md 高程公式给双信号：边框加深一档 + 面纸提亮一档（bg-raised）
export const cardCls =
  'min-w-0 rounded-none border border-enterprise-border bg-enterprise-surface shadow-hairline transition-colors duration-fast hover:border-enterprise-border-strong hover:bg-enterprise-raised'


// 注册 CTA 归因：点注册时记下入口渠道与来源，供新组织落成后的 referral
// 绑定随事实上报（ADR-0042 —— 不再发无条件赠金）。已登录时这些 CTA 跳
// 控制台，不记 —— 不替既有组织重复触发绑定。
export function useSignupCta() {
  const { user } = useAuth()
  const onSignupCta = () => {
    if (!user) markAcquisitionEntry('landing')
  }
  return { user, onSignupCta }
}

/**
 * 主 CTA 的分叉 —— 首屏、块 04 价格卡与块 05 自助支三处共用的同一根线。
 *
 * 已登录读者点 `/register` 看到的是注册表单（`Register.tsx` 无「已登录则弹回」
 * 分支，`AuthGate` 也不拦已登录访客进公开路径）—— 那是一条死路，不是体验差异。
 * 所以「注册 / 去部署」不是两个 CTA，是同一个 CTA 的两种状态：动词与目的地
 * 同串改，读者点之前能预测点完去哪（docs/landing-rewrite-brief.md §5 通则一）。
 *
 * `closed` 只在注册临时关闭且读者未登录时为真，调用方据此把链接换成维护提示
 * （`AUTH_CLOSED`，构建时烘焙）。
 */
export function usePrimaryCta() {
  const { user, onSignupCta } = useSignupCta()
  return {
    user,
    /** 已登录落深链 `/deployments?new=1`（ROUTE_MANIFEST 的列表路由 + 已注册深链参数）。 */
    to: user ? '/deployments?new=1' : '/register',
    /** 标签键跟状态走；调用方自己 t()，这里只给键。 */
    labelKey: user ? 'landing.nav.deploy' : 'landing.nav.register',
    onClick: onSignupCta,
    closed: !user && AUTH_CLOSED,
  }
}

export const primaryBtn =
  'landing-lift inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white transition-colors duration-fast hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'
export const secondaryBtn =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text backdrop-blur transition-colors duration-fast hover:border-enterprise-border-strong hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
// 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）时替换注册向 CTA 的占位 —
// 非交互 span，不带 hover/focus 类，视觉同款降透明。恢复开关后原 Link 原样回来。
export const closedCtaBtn =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 cursor-not-allowed items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white opacity-60'
export const closedCtaBtnGhost =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 cursor-not-allowed items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-muted opacity-60'

// 时长档切换控件（块 04 价目表）—— 一条连起来的轨道，四个等宽段，选中的那一段是
// 实心 indigo。四个散落的胶囊读起来像四个独立按钮（选哪个？），连成一条轨道才读成
// 「同一个控件的四个档」。两套段类串形状相同，只有配色不同：选中态只差一个颜色。
// 触达下限 44px 只在移动端生效（sm 起用 h-9），与 navPill 同一套断点规矩。
export const tierTrack =
  'grid w-full grid-cols-4 gap-1 rounded-full border border-enterprise-border bg-enterprise-surface p-1'
export const tierSegment =
  'inline-flex h-9 min-h-[44px] items-center justify-center rounded-full px-2 font-mono text-xs tracking-wide text-enterprise-muted transition-colors duration-fast hover:bg-enterprise-raised hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-surface motion-reduce:transition-none sm:min-h-0'
export const tierSegmentActive =
  'inline-flex h-9 min-h-[44px] items-center justify-center rounded-full bg-enterprise-indigo px-2 font-mono text-xs tracking-wide text-enterprise-on-accent transition-colors duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-1 focus-visible:ring-offset-enterprise-surface motion-reduce:transition-none sm:min-h-0'

// ─── 落地页 chrome 链接类 —— 顶栏导航 / 移动端抽屉 / 页脚四类目标共用的类串真源 ───
// 原先这些串在 Landing.tsx 里按出现位置各抄一份（顶栏抽了两个 const，登录链接与页脚
// 四分支仍是字面量），改 hover/焦点环只改到一部分：同一视觉角色出现两种行为。
// 现在按「视觉角色」命名，一处改全页跟随。
//   navLinkDesktop/Mobile — 顶栏内联项与抽屉项（lg 断点与内边距不同，故两份）
//   navPill               — 顶栏实心 indigo 胶囊（控制台 / 注册），44px 触达下限
//   footerLink            — 页脚栏内链接（button 与 a 同款，button 自行加 text-left）
//   beianLink             — 备案底条链接（父级已给 text-enterprise-subtle，只管 hover/焦点）
//   statusDot / statusDotAccent — 公告栏与 hero 徽章的脉冲圆点
export const statusDot = 'h-1.5 w-1.5 shrink-0 rounded-full bg-enterprise-indigo landing-status-pulse'
export const navLinkDesktop =
  'hidden whitespace-nowrap px-2 py-1 font-mono text-xs text-enterprise-muted transition-transform duration-fast hover:-translate-y-px hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo motion-reduce:transition-none lg:inline-flex'
export const navLinkMobile =
  'px-4 py-2.5 font-mono text-xs text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-inset'
export const navPill =
  'inline-flex h-9 min-h-[44px] shrink-0 whitespace-nowrap sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-5 text-xs font-medium tracking-wide text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'
export const footerLink =
  'text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
export const beianLink =
  'hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'

// 分节外壳 —— 落地页九段与 /calculator 共用同一版面节奏（锚点让位 sticky nav / 发丝分隔 /
// 纵向呼吸）。带底纸的那几段另加 relative isolate（底纸 absolute 定位的包含块 + 层叠上下文），
// 并在壳内第一行放 <div className="landing-paper">。此前 9 处各抄一串，改 py-16 只改到一处。
export const sectionShell = 'scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24'
export const sectionShellPapered = `relative isolate ${sectionShell}`
// 瓦片图标位 — features 大瓦片与 how 链条步骤卡的同一枚方形徽章
export const tileIcon =
  'inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo'
// 卡内 eyebrow（小标签）——pricing 三卡与 /calculator 共用同一口径的 mono 灰标签
export const eyebrowLabel = 'font-mono text-xs tracking-wide text-enterprise-subtle'
// 图纸家具标签（TITLE / LEGAL / LOCAL TIME / NOTES …）—— 两语言统一 EN mono、aria-hidden，
// 页脚签名格、hero 标尺条、faq 联系块同一式样
export const blueprintLabel = 'text-eyebrow uppercase text-enterprise-subtle'

// 落地页 → /calculator 的入口标记（router state，随 <Link state> 进历史条目）。
// 计算器页据此把顶部的「返回落地页」做成真回退（navigate(-1)）：走 traversal 才保住
// 历史条目，走 push 就是新条目 + 页首。没有标记的来路（直链、新标签、书签）退回普通
// <Link>，保住中键新开。新增入口必须带上它 —— 漏了不会报错，只会让返回静默退化。
export const CALC_ENTRY_STATE = { from: 'landing' } as const

// 滚动交接补上 traversal 缺的那一半：'/' 是懒挂载的，同文档回退时浏览器在骨架屏那一刻
// 就复原了滚动（实测离开 4200 → 回来 942，被当时那份矮文档夹住，之后没有第二次机会），
// 所以离开时自己记一笔，Landing 重新挂载时消费一次。记丢只是回到页首，不是坏路径。
function rememberLandingScroll() {
  window.sessionStorage.setItem(SK.landingScroll, String(Math.round(window.scrollY)))
}

/**
 * 落地页 → /calculator 的入口点击处理器：记滚动位 + 上报这一步，两件事是一套动作、
 * 不是两个可选项 —— 只做一半不会报错，只会静默丢掉返回位置或丢掉那条漏斗计数。
 * 计数为什么必须在前端：落地页→计算器是客户端导航，不产生任何 HTTP 请求，访问日志
 * 根本看不见这一步（口径与读法见 docs/landing-calculator.md §6）。
 */
export function onCalcEntryClick(step: FunnelStep) {
  return () => {
    rememberLandingScroll()
    reportFunnelStep(step)
  }
}

/** 读出并清掉（一次性）；无记录或记录为 0 时返回 null，调用方据此什么都不做。 */
export function consumeLandingScroll(): number | null {
  const raw = window.sessionStorage.getItem(SK.landingScroll)
  if (raw === null) return null
  window.sessionStorage.removeItem(SK.landingScroll)
  const y = Number(raw)
  return Number.isFinite(y) && y > 0 ? y : null
}
