// 价格 section — ADR-0041 Track B 专属端点包时（Track A 目录按 token 已随 ADR-0046 退役）。
// 从 Landing.tsx 拆出（#37）。

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Users } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { AUTH_CLOSED } from '@/lib/constants'
import { formatPrice } from '@/lib/format'
import { PACKAGE_BAND_ORDER, RESERVED_TIER_ORDER, reservedPackagePriceCents } from '@/lib/reservedPackages'
import { useLocale } from '@/stores/locale'
import { SectionHeader } from './chrome'
import { HEAD_FONT } from './content'
import { cardCls, primaryBtn, closedCtaBtn, useSignupCta } from './shared'

// 价格：单卡 — ADR-0041 Track B（专属端点包时档位）
export function PricingSection() {
  const { t } = useTranslation()
  const { user, onSignupCta } = useSignupCta()
  const { locale } = useLocale()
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
        {/* 单卡 — ADR-0041 Track B 专属端点（包天/周/月/季全包，期内常驻保温）。按卡时
            计费的 metered 已被 ADR-0041 降级为内部成本单位，不作为售卖单位上价格页；
            Track A 目录按 token 已随 ADR-0046 退役。tierNote 随卡内，giftNote 仍是
            卡下方的平台级条款；实心 indigo 顶标与主 CTA 归这张唯一的卡。 */}
        <div className="grid max-w-[720px] gap-6">
          {/* 专属端点 — tierNote 随卡内（此前在卡外下方统一渲染） */}
          <div className={cardCls + ' relative p-6'}>
            <span className="absolute -top-3 left-8 bg-enterprise-indigo px-3 py-1 font-mono text-xs font-medium text-white">{t('landing.pricing.scenarioReserved')}</span>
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
            {/* 单卡价目表 — 已发布包价的静态镜像（@/lib/reservedPackages），按卡带宽 × 时长
                展开四列；当前时长档整列提亮并与上方 segmented control 同步。真 <table> 语义，
                <sm 由 .table-wrap 横滑兜底（不撑破 390）。 */}
            <div className="mt-6 overflow-hidden rounded-none border border-enterprise-border">
              <div className="table-wrap">
                <table className="w-full min-w-[420px] border-collapse font-mono text-xs">
                  <caption className="sr-only">{t('landing.pricing.tableCaption')}</caption>
                  <thead>
                    <tr className="bg-enterprise-surface-raised">
                      <th scope="col" className="px-3 py-2 text-left font-medium text-enterprise-muted">{t('landing.pricing.tableBand')}</th>
                      {RESERVED_TIER_ORDER.map((k) => (
                        <th
                          key={k}
                          scope="col"
                          aria-current={tier === k ? 'true' : undefined}
                          className={`px-3 py-2 text-right font-medium ${tier === k ? 'bg-enterprise-indigo/10 text-enterprise-text' : 'text-enterprise-muted'}`}
                        >
                          {t(`landing.pricing.tier.${k}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {PACKAGE_BAND_ORDER.map((band) => (
                      <tr key={band} className="border-t border-enterprise-border">
                        <th scope="row" className="px-3 py-2 text-left font-medium text-enterprise-subtle">{band}</th>
                        {RESERVED_TIER_ORDER.map((k) => {
                          const cents = reservedPackagePriceCents(band, 1, k)
                          return (
                            <td
                              key={k}
                              aria-current={tier === k ? 'true' : undefined}
                              className={`px-3 py-2 text-right tabular-nums ${tier === k ? 'bg-enterprise-indigo/10 text-enterprise-text' : 'text-enterprise-muted'}`}
                            >
                              {cents === undefined ? '—' : formatPrice(cents / 100, { locale })}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-enterprise-border px-3 py-2 font-mono text-xs text-enterprise-subtle">{t('landing.pricing.tableNote')}</p>
            </div>
            <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.tierNote')}</p>
            {user || !AUTH_CLOSED ? (
              <PublicLink to={user ? '/deployments/new' : '/register'} onClick={onSignupCta} className={`${primaryBtn} mt-8 w-full`}>
                {t('landing.pricing.reservedCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </PublicLink>
            ) : (
              <span aria-disabled="true" className={`${closedCtaBtn} mt-8 w-full`}>{t('landing.closedCta')}</span>
            )}
          </div>
        </div>

        {/* 邀请奖励条 — 邀请主张的归属段（docs/landing-copy.md §1/§3）；giftNote 内的半句
            是该主张唯一的条款回声（主张 ≤2 次规则的 2/2）。不设按钮——卡内注册 CTA 紧邻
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

        {/* 赠送细则只在这一处（另一处为公告栏兜底文案）—— 平台级条款 */}
        <p className="mx-auto mt-4 max-w-[64ch] text-center font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.giftNote')}</p>
      </div>
    </section>
  )
}
