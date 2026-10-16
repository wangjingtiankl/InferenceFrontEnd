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
