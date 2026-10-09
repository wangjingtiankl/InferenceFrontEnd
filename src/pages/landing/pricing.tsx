// 价格 section — ADR-0041 双轨（卡1 目录按 token | 卡2 专属端点包时）。
// 从 Landing.tsx 拆出（#37）。

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Users } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { AUTH_CLOSED } from '@/lib/constants'
import { SectionHeader } from './chrome'
import { MODEL_PRICE_ROWS, HEAD_FONT } from './content'
import { cardCls, primaryBtn, secondaryBtn, closedCtaBtn, closedCtaBtnGhost, useSignupCta } from './shared'

function PriceColHeader({ label }: { label: string }) {
  const i = label.lastIndexOf(' ')
  if (i === -1) return <>{label}</>
  return (
    <>
      <span className="sm:hidden">{label.slice(0, i)}</span>
      <span className="hidden whitespace-nowrap sm:inline">{label}</span>
      <span className="block whitespace-nowrap sm:hidden">{label.slice(i + 1)}</span>
    </>
  )
}

// 对比表 — 三列（公共 MaaS / 自己租卡 / Togence）。✓/✕ 按事实标注：
// 公共 MaaS 在免运维上是对的（✓），数据边界与验收上是短的；不单向抹黑。

// 价格：两张自足卡 — ADR-0041 双轨（目录按 token | 专属端点包时）
export function PricingSection() {
  const { t } = useTranslation()
  const { user, onSignupCta } = useSignupCta()
  const [tier, setTier] = useState<'day' | 'week' | 'month' | 'quarter'>('day')
  return (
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
              {/* 手机 text-3xl 单行放下整句（text-4xl 会把「起」孤到第二行）；text-pretty 供 320px 兜底，
                  PC sm:text-4xl 单行不受影响 */}
              <span className="text-3xl font-semibold tabular-nums tracking-tight text-enterprise-text text-pretty sm:text-4xl" style={{ fontFamily: HEAD_FONT }}>{t('landing.pricing.tokensPrice')}</span>
            </div>
            <p className="mt-3 text-base leading-7 text-enterprise-muted">{t('landing.pricing.tokensDesc')}</p>
            {user || !AUTH_CLOSED ? (
              <PublicLink to={user ? '/dashboard' : '/register'} onClick={onSignupCta} className={`${primaryBtn} mt-8 w-full`}>
                {t('landing.pricing.tokensCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </PublicLink>
            ) : (
              <span aria-disabled="true" className={`${closedCtaBtn} mt-8 w-full`}>{t('landing.closedCta')}</span>
            )}
            {/* 模型价目表（PLACEHOLDER，必须替换）：输入/输出/上下文三列渲染占位值，
                分价与窗口就位后回填 —— 替换点见文件头 MODEL_PRICE_ROWS 注释 */}
            <div className="mt-6 overflow-hidden rounded-control border border-enterprise-border bg-enterprise-bg" role="table" aria-label={String(t('landing.pricing.tokens'))}>
              <div role="row" className="grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-px bg-enterprise-border font-mono text-xs">
                <div role="columnheader" className="bg-enterprise-surface-raised px-2 py-1.5 text-enterprise-subtle">{t('landing.pricing.priceCol.model')}</div>
                <div role="columnheader" className="bg-enterprise-surface-raised px-2 py-1.5 text-enterprise-subtle"><PriceColHeader label={String(t('landing.pricing.priceCol.input'))} /></div>
                <div role="columnheader" className="bg-enterprise-surface-raised px-2 py-1.5 text-enterprise-subtle"><PriceColHeader label={String(t('landing.pricing.priceCol.output'))} /></div>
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
            {user || !AUTH_CLOSED ? (
              <PublicLink to={user ? '/deployments/new' : '/register'} onClick={onSignupCta} className={`${secondaryBtn} mt-8 w-full`}>
                {t('landing.pricing.reservedCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </PublicLink>
            ) : (
              <span aria-disabled="true" className={`${closedCtaBtnGhost} mt-8 w-full`}>{t('landing.closedCta')}</span>
            )}
          </div>
        </div>

        {/* 邀请奖励条 — 邀请主张的归属段（docs/landing-copy.md §1/§3）；giftNote 内的半句
            是该主张唯一的条款回声（主张 ≤2 次规则的 2/2）。不设按钮——两卡注册 CTA 紧邻
            其上，单一目标规则（§1 规则 6）；账龄/上限/有效期口径与控制台 ReferralCard 同源。 */}
        <div className="mt-6 flex flex-col items-start gap-4 rounded-control border border-enterprise-border bg-enterprise-surface p-5 sm:flex-row sm:items-center sm:p-6">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.referral.title')}</p>
            <p className="mt-1 text-sm font-medium text-enterprise-text sm:text-base">{t('landing.referral.desc')}</p>
            <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.referral.terms')}</p>
          </div>
        </div>

        {/* 赠送细则只在这一处（另一处为公告栏兜底文案）—— 平台级条款，两卡共用 */}
        <p className="mx-auto mt-4 max-w-[64ch] text-center font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.giftNote')}</p>
      </div>
    </section>
  )
}
