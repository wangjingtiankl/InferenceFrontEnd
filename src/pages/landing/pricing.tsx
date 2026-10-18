// 价格 section — 三张并排：ADR-0041 Track B 专属端点包时 + 按次的训练与评测（`PerUseCard`，
// ADR-0049/0050 的形态；Track A 目录按 token 已随 ADR-0046 退役）。
// 从 Landing.tsx 拆出（#37）。

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Calculator as CalculatorIcon, Users } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { AUTH_CLOSED } from '@/lib/constants'
import { formatCnyWhole } from '@/lib/format'
import { estimateMigration, monthlyComparison, type CalculatorInput } from '@/lib/tcoCalculator'
import { SectionHeader } from './chrome'
import { HEAD_FONT, sectionIndex } from './content'
import { cardCls, primaryBtn, closedCtaBtn, secondaryBtn, useSignupCta, CALC_ENTRY_STATE, onCalcEntryClick, sectionShellPapered, eyebrowLabel } from './shared'

// 算账钩子的示例账 —— 与 /calculator 的默认值同一个形状，派生走同一个
// monthlyComparison（公式不在这里重落一次）。**框定它的是一个形状，不是模型规模**：
// 公开计算器不再替读者判容量（`paramPlan` 整段退役），所以这里也不给「7–13B 模型」。
// 窗口固定「月」，与 ratioNote 同口径。
const HOOK_EXAMPLE: CalculatorInput = {
  stack: 'cloud-gpu',
  band: '48G',
  cards: 1,
  tier: 'month',
}
const hookExample = monthlyComparison(HOOK_EXAMPLE)
// 迁入成本（人日）—— 与 /calculator 的「迁移工作量」同一张表、同一 stack；本页只报合计区间，
// 三条腿的拆解留在计算器页。人日主张的归属位是计算器页，这是第 2 次（§1 规则 3 的 2/2）。
const hookMigration = estimateMigration(HOOK_EXAMPLE.stack)

/** 按次的两张卡（训练 / 评测）—— 与包时卡同款卡面：大字号位给计费单位而非金额，
 *  条款行 `mt-auto` 钉到底部，与包时卡的 CTA 底边对齐（lg 下三卡同高）。
 *  spec 块填的是卡里剩下的空位，逐行都是控制台页面上已有的字段名（预估卡 `billing.estimate.*`
 *  的输入项、评测详情与 `billing.evalCharges.*` 的列）——按次给不出金额，给得出「填什么、看得到什么」。 */
function PerUseCard({ cardKey }: { cardKey: 'training' | 'eval' }) {
  const { t } = useTranslation()
  const spec = t(`landing.pricing.perUse.${cardKey}.spec`, { returnObjects: true }) as unknown as Array<{ k: string; v: string }>
  const p = (suffix: string) => t(`landing.pricing.perUse.${cardKey}.${suffix}`)
  return (
    <div className={cardCls + ' flex flex-col p-6'}>
      <p className={eyebrowLabel}>{p('eyebrow')}</p>
      <div className="mt-6 flex flex-wrap items-baseline gap-3">
        <span className="text-4xl font-semibold tracking-tight text-enterprise-text" style={{ fontFamily: HEAD_FONT }}>{p('unit')}</span>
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

// 价格：包时（专属端点单卡档位，ADR-0041 Track B）+ 按次（训练/评测，ADR-0049/0050 形态）
export function PricingSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const { user, onSignupCta } = useSignupCta()
  const [tier, setTier] = useState<'day' | 'week' | 'month' | 'quarter'>('day')
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  // 钩子的两个数都在派生面上，条件句与算账器同一处判：倍数只在自建现金 ≥ 同容量包月价时
  // 有（`ratio === null`）。这个示例形状（48G×1）恒过线，但条件不是本页写死的 —— 换档
  // 换值时它跟着算账器一起消失，不留一句可能为假的话。
  const { band: hookBand, cards: hookCards, tierCents: hookCents, ratio: hookRatio } = hookExample
  // 「省麻烦」的可验证形式：自建那笔现金里，真正是**人的时间**的部分。口径与百分比由计算层
  // 一处算出（`SelfHostEstimate.opsCny` / `.opsSharePct`，见 @/lib/tcoCalculator），本页只读不算
  // —— 算账公开面的纪律是「只派生、不重落公式」，同一个数不能在页面上出现两份算法。
  const opsShare = hookExample.selfHost
    ? { cny: yuan(hookExample.selfHost.opsCny), pct: hookExample.selfHost.opsSharePct }
    : null
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
  const hookRow = hookCents != null ? { cap: `${hookBand} · ${hookCards} ${t('calculator.cardsUnit', { count: hookCards })} · ${t('calculator.tier.month')}`, price: yuan(hookCents / 100) } : null
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.pricing.pricingTitle'))}
          index={sectionIndex('pricing')}
          title={String(t('landing.pricing.title'))}
          subtitle={String(t('landing.pricing.subtitle'))}
          titleId="pricing-title"
        />
      </div>
      <div className="mt-16 px-4 sm:px-6">
        {/* 三张并排 — 包时（ADR-0041 Track B 专属端点）+ 按作业（训练）+ 按次（评测）。
            按卡时计费的 metered 已被 ADR-0041 降级为内部成本单位、Track A 目录按 token 已随
            ADR-0046 退役，两者都不再是售卖单位。tierNote 随卡内，giftNote 是卡下方的平台级
            条款；实心 indigo 顶标与主 CTA 仍归包时那一张。 */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 专属端点 — tierNote 随卡内（此前在卡外下方统一渲染） */}
          <div className={cardCls + ' relative flex flex-col p-6'}>
            <span className="absolute -top-3 left-8 bg-enterprise-indigo px-3 py-1 font-mono text-xs font-medium text-white">{t('landing.pricing.scenarioReserved')}</span>
            <p className={eyebrowLabel}>{t('landing.pricing.reserved')}</p>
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
            {/* 主 CTA 钉底 —— 只有这张卡有实心顶标与主按钮（单一目标，§1 规则 6） */}
            <div className="mt-auto pt-6">
              {user || !AUTH_CLOSED ? (
                <PublicLink to={user ? '/deployments?selectGpu=1' : '/register'} onClick={onSignupCta} className={`${primaryBtn} group w-full`}>
                  {t('landing.pricing.reservedCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </PublicLink>
              ) : (
                <span aria-disabled="true" className={`${closedCtaBtn} w-full`}>{t('landing.closedCta')}</span>
              )}
            </div>
          </div>

          {/* 训练与评测 — 按次的两张卡，只讲形态不讲单价：ADR-0049 定的是形态，
              rate(model_tier) 与 floor 仍是待定的独立决定（校准样本未到位），ADR-0050 的
              评测档位表今日按设计为空。所以卡上能给对客的是「按作业/按次 + 确认前给得出花费」，
              控制台里可核（预估卡 `billing.estimate.*`、评测费用行 `billing.evalCharges.*`）；
              「锁定报价、只为交付付费、包时端点内训练免计量」后端已定但 UI 未接，写上即虚假声称。 */}
          <PerUseCard cardKey="training" />
          <PerUseCard cardKey="eval" />
        </div>
        {/* 价格确定性 —— 2026 唯一可卖的价格轴：只说锁价这件事本身，不与任何第三方比价，
            也不暗示水平便宜（那是 product.md 明令禁止的卖法）。 */}
        <p className="mt-4 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.certaintyNote')}</p>
        <p className="mt-2 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.perUse.terms')}</p>

        <div className="mt-6">
          {/* 算账钩子 — 三行示例账 + 入口。明细、迁移工作量与口径折叠区都在 /calculator，
              本页不再重复论证；数字来自 monthlyComparison，与计算器页同一派生面。 */}
          <div className="rounded-control border border-enterprise-border bg-enterprise-bg p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-surface text-enterprise-indigo">
                <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className={eyebrowLabel}>{t('landing.pricing.calcHook.caption')}</p>
                {hookRow ? (
                  <>
                    <p className="group mt-2 font-mono text-xs leading-5 text-enterprise-muted">
                      {t('landing.pricing.calcHook.example')}{' '}
                      <span className="tabular-nums text-enterprise-text">{hookRow.cap}</span>{' '}
                      <span aria-hidden="true" className="landing-chev">→</span>{' '}
                      <span className="tabular-nums text-enterprise-text">{hookRow.price}</span>
                    </p>
                    {hookRatio != null ? (
                      <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t('calculator.ratioNote', { x: hookRatio.toFixed(1) })}</p>
                    ) : null}
                    {/* 省时间 / 省麻烦的两条实证：自建那笔钱里有多少是人，以及换过来要花几人日。
                        两条都复用 monthlyComparison + estimateMigration 的输出，本页不重算。 */}
                    {opsShare ? (
                      <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                        {t('landing.pricing.calcHook.opsShare', { cny: opsShare.cny, pct: opsShare.pct })}
                      </p>
                    ) : null}
                    <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                      {t('landing.pricing.calcHook.migration', {
                        stack: t(`calculator.stack.${HOOK_EXAMPLE.stack}`),
                        days: `${days(hookMigration.minDays)}–${days(hookMigration.maxDays)}`,
                        unit: t('calculator.manDay'),
                      })}
                    </p>
                  </>
                ) : null}
                <PublicLink
                  to="/calculator"
                  state={CALC_ENTRY_STATE}
                  onClick={onCalcEntryClick('calculator_click_pricing')}
                  className={`${secondaryBtn} group mt-4`}
                >
                  {t('landing.pricing.calcHook.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </PublicLink>
              </div>
            </div>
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
            <p className={eyebrowLabel}>{t('landing.referral.title')}</p>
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
