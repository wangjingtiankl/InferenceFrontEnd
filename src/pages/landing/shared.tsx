// 跨 section 共享 — 卡面类、CTA 按钮类、复制用 curl 命令、注册归因回调，
// 以及 /calculator 的入口标记与滚动交接。从 Landing.tsx 拆出（#37）。

import { useAuth } from '@/stores/auth'
import { markAcquisitionEntry } from '@/lib/acquisition'
import { reportFunnelStep, type FunnelStep } from '@/lib/report'
import { SK } from '@/lib/storageKeys'

// Hero 复制按钮与 CTA 段共用的同一条命令 —— 单一来源，避免两处漂移；
// 缺 host 与鉴权头就不可运行，所以都写全。model 是部署名（gateway 契约），
// host 取 openapi.yaml servers 的线上单 host。
//
// 真源是下面的 CURL_LINES（带语义色类的 token 行）：CURL_SNIPPET 由它拼出来，
// 卡片上渲染的也是它 —— 「看到的」与「复制到的」按构造即同一串字符，不存在两处手抄漂移。
export type CurlToken = { t: string; c?: 'cmd' | 'url' | 'flag' | 'key' | 'val' | 'punct' }

export const CURL_LINES: ReadonlyArray<ReadonlyArray<CurlToken>> = [
  [
    { t: 'curl', c: 'cmd' },
    { t: ' ' },
    { t: 'https://togence.com/api/v1/chat/completions', c: 'url' },
    { t: ' ', c: 'punct' },
    { t: '\\', c: 'punct' },
  ],
  [
    { t: '  ', c: 'punct' },
    { t: '-H', c: 'flag' },
    { t: ' ', c: 'punct' },
    { t: '"', c: 'punct' },
    { t: 'Authorization', c: 'key' },
    { t: ': ', c: 'punct' },
    { t: 'Bearer sk-...', c: 'val' },
    { t: '"', c: 'punct' },
    { t: ' ', c: 'punct' },
    { t: '-H', c: 'flag' },
    { t: ' ', c: 'punct' },
    { t: '"', c: 'punct' },
    { t: 'Content-Type', c: 'key' },
    { t: ': ', c: 'punct' },
    { t: 'application/json', c: 'val' },
    { t: '"', c: 'punct' },
    { t: ' ', c: 'punct' },
    { t: '\\', c: 'punct' },
  ],
  [
    { t: '  ', c: 'punct' },
    { t: '-d', c: 'flag' },
    { t: ' ', c: 'punct' },
    { t: "'", c: 'punct' },
    { t: '"model"', c: 'key' },
    { t: ':', c: 'punct' },
    { t: '"my-deployment"', c: 'val' },
    { t: ',', c: 'punct' },
    { t: '"messages"', c: 'key' },
    { t: ':', c: 'punct' },
    { t: '[', c: 'punct' },
    { t: '{', c: 'punct' },
    { t: '"role"', c: 'key' },
    { t: ':', c: 'punct' },
    { t: '"user"', c: 'val' },
    { t: ',', c: 'punct' },
    { t: '"content"', c: 'key' },
    { t: ':', c: 'punct' },
    { t: '"hi"', c: 'val' },
    { t: '}', c: 'punct' },
    { t: ']', c: 'punct' },
    { t: '}', c: 'punct' },
    { t: "'", c: 'punct' },
  ],
]

export const CURL_SNIPPET = CURL_LINES.map((line) => line.map((tok) => tok.t).join('')).join('\n')

// CTA 卡页眉的窗口题签 —— 与 CURL_LINES[0] 的 host+path 同源事实，抄错了两处都会显眼；
// 是图纸家具（EN mono，aria-hidden 同页脚 TITLE/LEGAL 先例），不是可翻译文案。
export const CURL_ENDPOINT_LABEL = 'POST /api/v1/chat/completions'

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

export const primaryBtn =
  'landing-lift inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white transition-colors duration-fast hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'
export const secondaryBtn =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text backdrop-blur transition-colors duration-fast hover:border-enterprise-border-strong hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
// 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）时替换注册向 CTA 的占位 —
// 非交互 span，不带 hover/focus 类，视觉同款降透明。恢复开关后原 Link 原样回来。
export const closedCtaBtn =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 cursor-not-allowed items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white opacity-60'
export const closedCtaBtnGhost =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 cursor-not-allowed items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text opacity-60'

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
