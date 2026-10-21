// 块 04 `pricing`（图号 04）— 模型规模 × 四种时长，先看到价格再决定。
//
// 行是**读者声明的负载**（模型规模档），列是时长档；格子里是平台自己发布的全含价。
// 档位、卡数、卡型、费率一个都不出现 —— 机器对读者隐身（ADR-0052 §公开面）：
// 公开面能给的只是「你声明这个负载，起价是这个」，承诺由控制台的报价给。
//
// 取值规则：`publicSizeRowPrices(sizeB)`（读 `@/lib/publicRateCard` —— 后端生成的
// 费率卡产物，真源 `scripts/public-rate-card.ts`），显示走 `formatCnyWhole`
// （屏上自洽的那一支，与 /calculator 共用同一取整口径）。页面上不再有手写价格文案 ——
// 改价只改后端费率卡一处，落地页与 /calculator 读同一份数据，构造上不可能分叉。
//
// 表里的价有一个明写的假设：上下文 32K、并发 8（`PUBLIC_TABLE_ASSUMPTION`）。
// 读者换一个上下文或并发，进 /calculator 算 —— 那一页与本页同源同算式。
import { useTranslation } from 'react-i18next'
import { Users } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_SIZE_LADDER,
  PUBLIC_TABLE_ASSUMPTION,
  PUBLIC_TIER_ORDER,
  publicSizeRowPrices,
  type PublicTier,
  type PublicTierPrice,
} from '@/lib/publicRateCard'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import { cardCls, closedCtaBtn, eyebrowLabel, primaryBtn, sectionShellPapered, usePrimaryCta } from './shared'

/** 一张价目表格子的单价（CNY）—— 费率卡的读法只有这一处，表格面按它渲染。 */
function cellPrice(prices: PublicTierPrice[], tier: PublicTier): number | null {
  const cents = prices.find((p) => p.tier === tier)?.cents
  return cents === undefined ? null : cents / 100
}

/** 按次的两张卡（训练 / 评测）—— 与包时卡同款卡面：大字号位给计费单位而非金额，
 *  条款行 `mt-auto` 钉到底部。spec 块填的是卡里剩下的空位，逐行都是控制台页面上
 *  已有的字段名（预估卡 `billing.estimate.*` 的输入项、评测详情与
 *  `billing.evalCharges.*` 的列）——按次给不出金额，给得出「填什么、看得到什么」。 */
function PerUseCard({ cardKey }: { cardKey: 'training' | 'eval' }) {
  const { t } = useTranslation()
  const spec = t(`landing.pricing.perUse.${cardKey}.spec`, { returnObjects: true }) as unknown as Array<{ k: string; v: string }>
  const p = (suffix: string) => t(`landing.pricing.perUse.${cardKey}.${suffix}`)
  return (
    <div className={cardCls + ' flex flex-col p-6'}>
      <p className={eyebrowLabel}>{p('eyebrow')}</p>
      <div className="mt-6 flex flex-wrap items-baseline gap-3">
        <span className="text-4xl font-semibold tracking-tight text-enterprise-text">{p('unit')}</span>
        <span className="text-sm text-enterprise-muted">{p('unitNote')}</span>
      </div>
      <p className="mt-3 text-base leading-7 text-enterprise-muted">{p('desc')}</p>
      <div className="mt-5 border-t border-enterprise-border pt-4">
        <p className={eyebrowLabel}>{p('specTitle')}</p>
        <dl className="mt-2.5 space-y-1.5 font-mono text-xs leading-5">
          {spec.map((row) => (
            <div key={row.k} className="flex gap-3">
              <dt className="w-14 shrink-0 text-enterprise-subtle">{row.k}</dt>
              <dd className="min-w-0 flex-1 text-enterprise-muted">{row.v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-auto pt-6 font-mono text-xs leading-5 text-enterprise-subtle">{p('note')}</p>
    </div>
  )
}

export function PricingSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const cta = usePrimaryCta()
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.pricing.eyebrow'))}
          index={sectionIndex('pricing')}
          title={String(t('landing.pricing.title'))}
          subtitle={String(t('landing.pricing.subtitle'))}
          titleId="pricing-title"
        />
      </div>
      <div className="mt-16 px-4 sm:px-6">
        {/* 价目表 — 行 = 模型规模档（PUBLIC_SIZE_LADDER，= 费率卡的列出顺序），列 = 时长档。
            表头带一句「包天价就是闲置那天的价」—— §2.5 第一条的连读防线：读者
            把这一块与块 03 那格并读时，不许推出「我们没有闲置成本」。 */}
        <div className={cardCls + ' p-5 sm:p-6'}>
          <p className="font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.tableNote')}</p>
          {/* 390 不横滑：格子用 auto 布局 + tabular-nums，价格逐位同宽；
              旧 compare 表就是横滑翻车的那一块，这条是本轮的验收对象。 */}
          <table className="mt-4 w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-enterprise-border">
                <th scope="col" className="py-2 pr-3 font-mono text-xs font-normal text-enterprise-subtle">
                  {t('landing.pricing.sizeColumn')}
                </th>
                {PUBLIC_TIER_ORDER.map((tier) => (
                  <th key={tier} scope="col" className="py-2 pr-3 text-right font-mono text-xs font-normal text-enterprise-subtle">
                    {t(`landing.pricing.tier.${tier}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PUBLIC_SIZE_LADDER.map((sizeB, rowIndex) => {
                const rowPrices = publicSizeRowPrices(sizeB)
                return (
                  <tr key={sizeB} className={rowIndex === 0 ? '' : 'border-t border-enterprise-border'}>
                    <th scope="row" className="py-3 pr-3 text-left font-mono text-sm font-medium text-enterprise-text">
                      {`≤${sizeB}B`}
                    </th>
                    {PUBLIC_TIER_ORDER.map((tier) => {
                      const price = cellPrice(rowPrices, tier)
                      return (
                        <td key={tier} className="py-3 pr-3 text-right font-mono text-sm tabular-nums text-enterprise-text">
                          {/* 这一档没有发布价时不写「—」：破折号是死数，读者看不出是装不下还是页面坏了。
                              公开面不猜价，回落到「按需报价」（控制台按读者声明的负载报价）。 */}
                          {price === null ? t('landing.pricing.onDemand') : yuan(price)}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-4 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.tierNote')}</p>
        </div>
        {/* 假设行 — 表里的价在什么负载下成立（上下文 32K / 并发 8），以及「起价」的边界：
            公开面给的是起价，承诺由控制台的报价给。假设与规格取整口径都必须写在页面上，
            否则读者会把这一行当成「任何上下文都这个价」。 */}
        <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">
          {t('landing.pricing.assumptionNote', {
            context: `${PUBLIC_TABLE_ASSUMPTION.contextTokens / 1024}K`,
            concurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
          })}
        </p>

        {/* 按次两卡 — ADR-0049 定的是形态，rate 与 floor 仍是待定决定，ADR-0050 的
            评测档位表今日按设计为空。所以卡上不给任何金额，只给形态与可核字段。
            「锁定报价、只为交付付费、包时端点内训练免计量」后端已定但 UI 未接，
            写上即虚假声称。 */}
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <PerUseCard cardKey="training" />
          <PerUseCard cardKey="eval" />
        </div>

        {/* 条款三行 — 赠送与邀请的完整口径在下面的邀请条与 giftNote；这里写锁价与
            按次账单核法。锁价只说「期内就是这个数」，不写「不随上游调价」：上游重新
            定价打的是公共 API 读者，不是按卡时付费的我们。 */}
        <div className="mt-8 space-y-2">
          <p className="font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.certaintyNote')}</p>
          <p className="font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.perUse.terms')}</p>
          <p className="font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.invoice')}</p>
        </div>

        {/* 主 CTA — 块 04 的价格卡内 CTA：匿名 /register，已登录深链
            /deployments?new=1（`usePrimaryCta` 是首屏与块 05 共用的同一根分叉）。 */}
        <div className="mt-6">
          {!cta.closed ? (
            <PublicLink to={cta.to} onClick={cta.onClick} className={`${primaryBtn} group`}>
              {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          ) : (
            <span aria-disabled="true" className={closedCtaBtn}>{t('landing.closedCta')}</span>
          )}
        </div>

        {/* 邀请奖励条 — 邀请主张的归属段（docs/landing-copy.md §1/§3）。不设按钮：
            上面的注册 CTA 紧邻其上，单一目标规则。账龄/上限/有效期口径与控制台
            ReferralCard 同源。 */}
        <div className="mt-6 flex flex-col items-start gap-4 rounded-control border border-enterprise-border bg-enterprise-surface p-5 sm:flex-row sm:items-center sm:p-6">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className={eyebrowLabel}>{t('landing.pricing.referral.title')}</p>
            <p className="mt-1 text-sm font-medium text-enterprise-text sm:text-base">{t('landing.pricing.referral.desc')}</p>
            <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.referral.terms')}</p>
          </div>
        </div>
        {/* 赠送细则只在这一处（另一处为公告栏兜底文案）—— 平台级条款 */}
        <p className="mx-auto mt-4 max-w-[64ch] text-center font-mono text-xs leading-5 text-enterprise-subtle">
          {t('landing.pricing.giftNote')}
        </p>
      </div>
    </section>
  )
}
