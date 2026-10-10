// 跨 section 共享 — 卡面类、CTA 按钮类、复制用 curl 命令、注册归因回调。
// 从 Landing.tsx 拆出（#37）。

import { useAuth } from '@/stores/auth'
import { markAcquisitionEntry } from '@/lib/acquisition'

// Hero 复制按钮与 CTA 段共用的同一条命令 —— 单一来源，避免两处漂移；
// 缺 host 与鉴权头就不可运行，所以都写全。model 是部署名（gateway 契约），
// host 取 openapi.yaml servers 的线上单 host。
export const CURL_SNIPPET =
  `curl https://togence.com/api/v1/chat/completions \\\n` +
  `  -H "Authorization: Bearer sk-..." -H "Content-Type: application/json" \\\n` +
  `  -d '{"model":"my-deployment","messages":[{"role":"user","content":"hi"}]}'`

// hover 按 DESIGN.md 高程公式给双信号：边框加深一档 + 面纸提亮一档（bg-raised）
export const cardCls =
  'min-w-0 rounded-none border border-enterprise-border bg-enterprise-surface shadow-hairline transition-colors duration-150 hover:border-enterprise-border-strong hover:bg-enterprise-raised'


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
  'landing-lift inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg'
export const secondaryBtn =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text backdrop-blur hover:border-enterprise-border-strong hover:bg-enterprise-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
// 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）时替换注册向 CTA 的占位 —
// 非交互 span，不带 hover/focus 类，视觉同款降透明。恢复开关后原 Link 原样回来。
export const closedCtaBtn =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 cursor-not-allowed items-center justify-center rounded-full bg-enterprise-indigo px-6 text-sm font-medium text-white opacity-60'
export const closedCtaBtnGhost =
  'inline-flex h-11 min-h-[44px] sm:min-h-0 cursor-not-allowed items-center justify-center rounded-full border border-enterprise-border bg-enterprise-surface px-5 text-sm font-medium text-enterprise-text opacity-60'
