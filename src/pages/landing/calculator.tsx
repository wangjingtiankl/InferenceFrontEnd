// 「算账」计算器 section — GH #189（GTM 计划 §6 lever 1）。纯前端、无网络、无采集：
// 输入现状 → 输出（容量档建议 + 自建同容量月成本 + 迁移工作量）。
//
// 纪律（GH #189 定价裁决）：
// · 对照基准是**用户自己拼链路的成本**，不是竞品价目表 —— 本段不出现任何第三方的
//   产品/单价对比，只有「自建」与「我们」两列；
// · 成本论证只作佐证，不作主张 —— 结论句落在「省心 / 全流程」，不落在「最便宜」；
// · 价格只走 @/lib/reservedPackages（时长档全含价），内部卡时费率绝不出现。
// 假设与阈值全在 @/lib/tcoCalculator（唯一复核面，待产品侧裁定）。

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { AUTH_CLOSED } from '@/lib/constants'
import { Input, Label, Select } from '@/components/ui/input'
import { formatCount, formatPrice } from '@/lib/format'
import { reservedPackagePriceCents, RESERVED_TIER_ORDER } from '@/lib/reservedPackages'
import {
  CALC_ASSUMPTIONS,
  estimateMigration,
  estimateSelfHostCost,
  PARAM_BANDS,
  recommendCapacity,
  STACK_OPTIONS,
  type CalculatorInput,
  type ParamBand,
  type StackOption,
} from '@/lib/tcoCalculator'
import { SectionHeader } from './chrome'
import { closedCtaBtn, primaryBtn, useSignupCta } from './shared'
import { cn } from '@/lib/utils'

/** ParamBand → i18n 叶子键（键名不含 `.`/数字开头，避免 i18next 分隔符歧义）。 */
const PARAMS_OPT_KEYS: Record<ParamBand, string> = {
  '0-7B': 'p7',
  '7-13B': 'p13',
  '13-30B': 'p30',
  '30-70B': 'p70',
  '70B+': 'p70p',
}

export function CalculatorSection({ onOpenContact }: { onOpenContact: () => void }) {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const { user, onSignupCta } = useSignupCta()

  const [stack, setStack] = useState<StackOption>('cloud-gpu')
  const [paramsBand, setParamsBand] = useState<ParamBand>('7-13B')
  const [tokensRaw, setTokensRaw] = useState('2000000')
  const [concurrencyRaw, setConcurrencyRaw] = useState('8')

  const input: CalculatorInput = {
    stack,
    paramsBand,
    dailyTokens: Number(tokensRaw),
    peakConcurrency: Number(concurrencyRaw),
  }

  // 纯算术、无副作用 —— 每次渲染直接算（比 useMemo 更简单，也没有依赖数组可漂移）。
  const rec = recommendCapacity(input)
  const selfHost = rec.band && rec.cards ? estimateSelfHostCost(rec.band, rec.cards) : null
  const migration = estimateMigration(stack)
  const monthlyCents = rec.band && rec.cards ? reservedPackagePriceCents(rec.band, rec.cards, 'month') : undefined
  const ratio = selfHost && monthlyCents ? selfHost.cashTotalCny / (monthlyCents / 100) : null

  // 价格一律以「分」进出（与 @/lib/reservedPackages 同单位），只在渲染处折成元。
  const priceOfCents = (cents: number) => formatPrice(cents / 100, { locale })
  const tierLabel = (tier: (typeof RESERVED_TIER_ORDER)[number]) => String(t(`landing.calc.tier.${tier}`))
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

  // 六项明细的口径，逐行取自 CALC_ASSUMPTIONS（假设块是唯一口径来源，读者可复算）。
  const a = CALC_ASSUMPTIONS
  const rentPerCard = rec.band ? a.rentCnyPerCardMonth[rec.band] : 0
  const num = (n: number) => formatCount(n, locale)
  const shDetail: Record<string, string> = {
    rent: t('landing.calc.shDetail.rent', {
      cards: rec.cards ?? 1,
      rent: num(rentPerCard),
      lo: num(Math.round(rentPerCard * 0.83)),
      hi: num(Math.round(rentPerCard * 1.39)),
    }),
    labor: t('landing.calc.shDetail.labor', { fte: a.opsFte, salary: num(a.loadedEngineerMonthlyCny) }),
    idle: t('landing.calc.shDetail.idle', { pct: Math.round(a.idleShareOfRent * 100) }),
    driver: t('landing.calc.shDetail.driver', { days: a.driverMaintenanceManDays, rate: num(a.manDayCny) }),
    incident: t('landing.calc.shDetail.incident', { days: a.incidentManDays, rate: num(a.manDayCny) }),
    coldStart: t('landing.calc.shDetail.coldStart', { starts: a.coldStartsPerDay, minutes: a.coldStartMinutes }),
  }

  return (
    <section
      id="calculator"
      className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24"
      aria-labelledby="calc-title"
    >
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.calc.eyebrow'))}
          index="06"
          title={String(t('landing.calc.title'))}
          subtitle={String(t('landing.calc.subtitle'))}
          titleId="calc-title"
        />
      </div>

      <div className="mt-14 grid gap-6 px-4 sm:px-6 lg:grid-cols-[4fr_8fr]">
        {/* 输入 — 左栏 */}
        <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
          <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.calc.inputsTitle')}</p>
          <div className="mt-5 flex flex-col gap-5">
            <div>
              <Label htmlFor="calc-stack">{t('landing.calc.stackLabel')}</Label>
              <Select
                id="calc-stack"
                className="mt-2 rounded-none"
                value={stack}
                onChange={(e) => setStack(e.target.value as StackOption)}
              >
                {STACK_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {t(`landing.calc.stack.${s}`)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="calc-params">{t('landing.calc.paramsLabel')}</Label>
              <Select
                id="calc-params"
                className="mt-2 rounded-none"
                value={paramsBand}
                onChange={(e) => setParamsBand(e.target.value as CalculatorInput['paramsBand'])}
              >
                {PARAM_BANDS.map((p) => (
                  <option key={p} value={p}>
                    {t(`landing.calc.paramsOpt.${PARAMS_OPT_KEYS[p]}`)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="calc-tokens">{t('landing.calc.tokensLabel')}</Label>
              <Input
                id="calc-tokens"
                type="number"
                min={0}
                step={100000}
                inputMode="numeric"
                className="mt-2 rounded-none tabular-nums"
                value={tokensRaw}
                onChange={(e) => setTokensRaw(e.target.value)}
              />
              <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.calc.tokensHint')}</p>
            </div>
            <div>
              <Label htmlFor="calc-concurrency">{t('landing.calc.concurrencyLabel')}</Label>
              <Input
                id="calc-concurrency"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                className="mt-2 rounded-none tabular-nums"
                value={concurrencyRaw}
                onChange={(e) => setConcurrencyRaw(e.target.value)}
              />
              <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.calc.concurrencyHint')}</p>
            </div>
          </div>
          <p className="mt-6 border-t border-enterprise-border pt-4 font-mono text-xs leading-5 text-enterprise-subtle">
            {t('landing.calc.privacy')}
          </p>
        </div>

        {/* 输出 — 右栏 */}
        <div className="flex min-w-0 flex-col gap-6">
          {/* 容量档建议 */}
          <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
            <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.calc.resTitle')}</p>

            {rec.kind === 'package' && rec.band && rec.cards && rec.tier && rec.packagePriceCents != null ? (
              <>
                <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
                  <span className="text-2xl font-semibold tracking-tight text-enterprise-text">
                    {rec.band} · {rec.cards} {t('landing.calc.cardsUnit', { count: rec.cards })} · {tierLabel(rec.tier)}
                  </span>
                  <span className="font-mono text-sm text-enterprise-muted">
                    {t('landing.calc.priceLabel')} {priceOfCents(rec.packagePriceCents)}
                  </span>
                </div>
                <p className="mt-2 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.calc.priceNote')}</p>

                <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-enterprise-border pt-4 text-sm">
                  <div>
                    <dt className="font-mono text-xs text-enterprise-subtle">{t('landing.calc.bandLabel')}</dt>
                    <dd className="mt-0.5 tabular-nums text-enterprise-text">{rec.band}</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-xs text-enterprise-subtle">{t('landing.calc.weightLabel')}</dt>
                    <dd className="mt-0.5 tabular-nums text-enterprise-text">{rec.weightVramGb} GB</dd>
                  </div>
                  <div>
                    <dt className="font-mono text-xs text-enterprise-subtle">{t('landing.calc.residentLabel')}</dt>
                    <dd className="mt-0.5 tabular-nums text-enterprise-text">
                      {rec.residentHoursPerDay.toFixed(1)} h/{t('landing.calc.perDay')}
                    </dd>
                  </div>
                </dl>

                {rec.tier !== 'day' && rec.thirtyDayBurstCents != null ? (
                  <div className="mt-5 border-t border-enterprise-border pt-4">
                    <p className="font-mono text-xs text-enterprise-subtle">
                      {t('landing.calc.burstLabel')} {priceOfCents(rec.thirtyDayBurstCents)}
                    </p>
                    <p className="mt-1 font-mono text-xs text-enterprise-indigo">
                      {t('landing.calc.saveLabel')} {priceOfCents(rec.thirtyDayBurstCents - rec.packagePriceCents)}
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="mt-4">
                <p className="text-lg font-medium text-enterprise-text">
                  {rec.kind === 'sales' ? t('landing.calc.salesTitle') : t('landing.calc.evalTitle')}
                </p>
                <p className="mt-2 text-sm leading-7 text-enterprise-muted">
                  {rec.kind === 'sales' ? t('landing.calc.salesBody') : t('landing.calc.evalBody')}
                </p>
              </div>
            )}
          </div>

          {/* 迁移工作量 */}
          <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
            <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.calc.migTitle')}</p>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              {migration.legs.map((leg) => (
                <li key={leg.key} className="flex items-baseline justify-between gap-4">
                  <span className="text-enterprise-muted">{t(`landing.calc.mig.${leg.key}`)}</span>
                  <span className="tabular-nums text-enterprise-text">
                    {days(leg.minDays)}–{days(leg.maxDays)} {t('landing.calc.manDay')}
                  </span>
                </li>
              ))}
              <li className="mt-1 flex items-baseline justify-between gap-4 border-t border-enterprise-border pt-3">
                <span className="font-medium text-enterprise-text">{t('landing.calc.migTotal')}</span>
                <span className="tabular-nums font-medium text-enterprise-text">
                  {days(migration.minDays)}–{days(migration.maxDays)} {t('landing.calc.manDay')}
                </span>
              </li>
            </ul>
          </div>

          {/* 自建 vs 我们（同容量，一个月） */}
          {selfHost && monthlyCents != null ? (
            <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-5 sm:p-6">
              <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('landing.calc.shTitle')}</p>
              <div className="mt-4 grid grid-cols-2 gap-4 border-b border-enterprise-border pb-4">
                <div>
                  <p className="font-mono text-xs text-enterprise-subtle">{t('landing.calc.shTotalLabel')}</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-enterprise-text">
                    {priceOfCents(selfHost.cashTotalCny * 100)}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-xs text-enterprise-subtle">{t('landing.calc.oursLabel')}</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-enterprise-indigo">{priceOfCents(monthlyCents)}</p>
                </div>
              </div>

              <dl className="mt-4 flex flex-col divide-y divide-enterprise-border">
                {selfHost.lines.map((line) => (
                  <div key={line.key} className="flex items-baseline justify-between gap-4 py-2.5">
                    <dt className="min-w-0 text-sm text-enterprise-muted">
                      {t(`landing.calc.sh.${line.key}`)}
                      {line.derived ? (
                        <span className="ml-2 border border-enterprise-border px-1.5 py-0.5 font-mono text-xs text-enterprise-subtle">
                          {t('landing.calc.shIdleTag')}
                        </span>
                      ) : null}
                      <span className="mt-0.5 block font-mono text-xs text-enterprise-subtle">{shDetail[line.key]}</span>
                    </dt>
                    <dd className="shrink-0 tabular-nums text-sm text-enterprise-text">{priceOfCents(line.cny * 100)}</dd>
                  </div>
                ))}
              </dl>

              {ratio != null ? (
                <p className="mt-4 border-t border-enterprise-border pt-4 text-sm leading-7 text-enterprise-muted">
                  {t('landing.calc.ratioNote', { x: ratio.toFixed(1) })}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* 每个裁决都有下一步：超容量 → 项目制（联系），其余 → 注册/部署（全页单一目标规则，
              自助与项目制两条线；注册停摆时按 pricing 卡同款的 closed 占位替换）。 */}
          {rec.kind === 'sales' ? (
            <button type="button" onClick={onOpenContact} className={cn(primaryBtn, 'self-start')}>
              {t('landing.calc.salesCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </button>
          ) : user || !AUTH_CLOSED ? (
            <PublicLink
              to={user ? '/deployments/new' : '/register'}
              onClick={onSignupCta}
              className={cn(primaryBtn, 'self-start')}
            >
              {t('landing.calc.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          ) : (
            <span aria-disabled="true" className={cn(closedCtaBtn, 'self-start')}>
              {t('landing.closedCta')}
            </span>
          )}

          <p className="font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.calc.footnote')}</p>
        </div>
      </div>
    </section>
  )
}
