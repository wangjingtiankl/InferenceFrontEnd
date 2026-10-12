/**
 * /calculator — 公开「算账」页（GH #189，原落地页 06 节）：四个输入 → 容量档建议 +
 * 自建同容量月成本 + 迁移工作量。**算式纯前端、不取业务数据** —— 控制面两个价格端点
 * （`POST /sizing/quote`、`GET /deployments/reserved/packages`）都挂 `requireUser`，
 * 未登录的获客面调不到，包价因此静态内置在 @/lib/reservedPackages。两处网络例外都不参与
 * 任何数字：会话探测（决定 CTA 是「注册」还是「控制台」，与落地页同款）和一次匿名浏览
 * 计数（`reportFunnelStep`，读法见 `docs/landing-calculator.md` §6）。
 *
 * 纪律（GH #189 定价裁决）：
 * · 对照基准是**用户自己拼链路的成本**，不是竞品价目表 —— 本页只有「自建」与「我们」两列；
 * · 成本论证只作佐证，不作主张 —— 结论句落在「省心 / 全流程」，不落在「最便宜」；
 * · 价格只走 @/lib/reservedPackages（时长档全含价），内部卡时费率绝不出现。
 * 假设与阈值全在 @/lib/tcoCalculator（唯一复核面，待产品侧裁定）；语义与两处待裁定项见
 * `docs/landing-calculator.md`。
 *
 * 公开路由（PUBLIC_PATHS），不进 ROUTE_MANIFEST，不带控制台 Layout。chrome 与 /docs 同款
 * 精简（Logo + 语言/主题 + 一个 CTA，单行页脚），不复刻落地页的公告条与分节导航轨；内容位
 * 顶部给一个「返回落地页」—— 带落地页入口标记时是真回退（navigate(-1)，滚动位置跟着回来），
 * 否则是普通链接。保留 `landing-shell` 坐标纸底色，因为这页的版面是在落地页同一套色板里调出来的。
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronDown, ChevronLeft } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import { PublicLink } from '@/components/PublicLink'
import { ContactModal } from '@/components/ContactModal'
import { useAuth } from '@/stores/auth'
import { AUTH_CLOSED } from '@/lib/constants'
import { markAcquisitionEntry } from '@/lib/acquisition'
import { reportFunnelStep } from '@/lib/report'
import { Input, Label, Select } from '@/components/ui/input'
import { formatCount, formatCnyWhole } from '@/lib/format'
import { RESERVED_TIER_ORDER } from '@/lib/reservedPackages'
import {
  CALC_ASSUMPTIONS,
  estimateMigration,
  monthlyComparison,
  PARAM_BANDS,
  STACK_OPTIONS,
  type CalculatorInput,
  type ParamBand,
  type StackOption,
} from '@/lib/tcoCalculator'
import { SectionHeader } from './landing/chrome'
import { closedCtaBtn, primaryBtn } from './landing/shared'
import { cn } from '@/lib/utils'

/** ParamBand → i18n 叶子键（键名不含 `.`/数字开头，避免 i18next 分隔符歧义）。 */
const PARAMS_OPT_KEYS: Record<ParamBand, string> = {
  '0-7B': 'p7',
  '7-13B': 'p13',
  '13-30B': 'p30',
  '30-70B': 'p70',
  '70B+': 'p70p',
}

export function Calculator() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [contactOpen, setContactOpen] = useState(false)

  // 公开路径不走 AuthGate 的 refresh()（见 App.tsx:AuthGate），本页自己验一次会话 ——
  // 否则登录用户直连 /calculator 只会看到「注册」而不是「控制台」，页内 CTA 也会错向。
  // 同一个 effect 里记一次浏览：这是本页唯一的上报，纯计数、不参与上面任何数字。
  useEffect(() => {
    void refresh()
    reportFunnelStep('calculator_view')
  }, [refresh])

  useEffect(() => {
    document.title = `${String(t('calculator.title'))} · Togence`
  }, [t])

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
  const { rec, selfHost, packageCents: monthlyCents, ratio } = monthlyComparison(input)
  const migration = estimateMigration(stack)

  // 归因：渠道仍是 `landing`（ACQUISITION_CHANNELS 是后端枚举，见 ADR-0042 —— 前端不能
  // 自己加一个 'calculator'），用 source slug 把入口面区分出来。
  const onSignupCta = () => {
    if (!user) markAcquisitionEntry('landing', 'calculator')
  }

  // 金额显示一律取整到「元」：分项之和 == 合计、差额 == 合计 − 包价，屏上算术自洽。
  // 取整口径在 @/lib/format（与落地页算账钩子同一函数）。
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const tierLabel = (tier: (typeof RESERVED_TIER_ORDER)[number]) => String(t(`calculator.tier.${tier}`))
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

  // 六项明细的口径，逐行取自 CALC_ASSUMPTIONS（假设块是唯一口径来源，读者可复算）。
  const a = CALC_ASSUMPTIONS
  const rentPerCard = rec.band ? a.rentCnyPerCardMonth[rec.band] : 0
  const num = (n: number) => formatCount(n, locale)
  const shDetail: Record<string, string> = {
    rent: t('calculator.shDetail.rent', {
      cards: rec.cards ?? 1,
      rent: num(rentPerCard),
      lo: num(Math.round(rentPerCard * 0.83)),
      hi: num(Math.round(rentPerCard * 1.39)),
    }),
    labor: t('calculator.shDetail.labor', { fte: a.opsFte, salary: num(a.loadedEngineerMonthlyCny) }),
    idle: t('calculator.shDetail.idle', { pct: Math.round(a.idleShareOfRent * 100) }),
    driver: t('calculator.shDetail.driver', { days: a.driverMaintenanceManDays, rate: num(a.manDayCny) }),
    incident: t('calculator.shDetail.incident', { days: a.incidentManDays, rate: num(a.manDayCny) }),
    coldStart: t('calculator.shDetail.coldStart', { starts: a.coldStartsPerDay, minutes: a.coldStartMinutes }),
  }

  // 屏上自洽：闲置行是 GPU 月租的拆解（derived），不参与合计；合计 = 各分项取整后之和，
  // 差额 = 显示合计 − 显示包价 —— 两个数都由这里产出，读者按屏幕数字即可复算。
  const selfHostDisplayTotal = selfHost
    ? selfHost.lines.reduce((sum, line) => (line.derived ? sum : sum + Math.round(line.cny)), 0)
    : 0
  const ourDisplayPrice = monthlyCents != null ? Math.round(monthlyCents / 100) : 0
  const differenceCny = selfHostDisplayTotal - ourDisplayPrice
  // 明细顺序：GPU 月租 → 其拆解（闲置，缩进子行，不参与合计）→ 其余四项。
  const breakdownLines = selfHost
    ? [
        ...selfHost.lines.filter((l) => l.key === 'rent'),
        ...selfHost.lines.filter((l) => l.key === 'idle'),
        ...selfHost.lines.filter((l) => l.key !== 'rent' && l.key !== 'idle'),
      ]
    : []

  // 返回位：从落地页入口进来 → 真回退。历史 traversal 自带浏览器滚动复原，落回离开时的
  // 位置；push 一条新条目只会落在页首。直链/新标签/书签没有这条历史（state 里没标记）
  // → 退回普通链接。页脚那一行保持 <Link>：它是清单（条款/隐私/落地页），href 要能中键新开。
  const cameFromLanding = (location.state as { from?: string } | null)?.from === 'landing'
  const backCls =
    'inline-flex items-center gap-1 font-mono text-xs tracking-wide text-enterprise-subtle hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo'
  const backInner = (
    <>
      <ChevronLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {t('calculator.backToLanding')}
    </>
  )

  return (
    <div className="landing-shell min-h-screen overflow-x-clip bg-enterprise-bg text-enterprise-text antialiased">
      <div className="mx-auto max-w-[1200px] border-x border-enterprise-border">
        <header className="flex h-16 min-w-0 items-center justify-between gap-4 border-b border-enterprise-border px-4 sm:px-6">
          <PublicLink to="/" aria-label="Togence" className="flex min-w-0 items-center gap-2.5 text-xs tracking-wide text-enterprise-text hover:text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            <Logo className="h-9 w-auto sm:h-10" />
            <span className="hidden text-enterprise-muted sm:inline">{t('landing.brand.enterprise')}</span>
          </PublicLink>
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageSwitch compact className="hidden sm:inline-flex" />
            <ThemeToggle compact className="hidden sm:inline-flex" />
            {user ? (
              <PublicLink to="/dashboard" className="inline-flex h-9 min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center rounded-full bg-enterprise-indigo px-5 text-xs font-medium tracking-wide text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg sm:min-h-0">{t('landing.nav.console')}</PublicLink>
            ) : AUTH_CLOSED ? null : (
              <PublicLink to="/register" onClick={onSignupCta} className="inline-flex h-9 min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center rounded-full bg-enterprise-indigo px-5 text-xs font-medium tracking-wide text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg sm:min-h-0">{t('landing.nav.register')}</PublicLink>
            )}
          </div>
        </header>

        <main id="calculator" aria-labelledby="calc-title" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
          <div className="landing-paper" aria-hidden="true" />
          <div className="px-4 sm:px-6">
            {/* 返回位 —— 页头 logo 也指向落地页，但那是个图形不是 affordance；
                本页是从落地页拆出去的，回去的路要写明。吃的是既有 key（页脚同款）。 */}
            <div className="mb-6 sm:mb-8">
              {cameFromLanding ? (
                <button type="button" onClick={() => navigate(-1)} className={backCls}>
                  {backInner}
                </button>
              ) : (
                <PublicLink to="/" className={backCls}>
                  {backInner}
                </PublicLink>
              )}
            </div>
            <SectionHeader
              eyebrow={String(t('calculator.eyebrow'))}
              title={String(t('calculator.title'))}
              subtitle={String(t('calculator.subtitle'))}
              titleId="calc-title"
            />
          </div>

          <div className="mt-14 grid gap-6 px-4 sm:px-6 lg:grid-cols-[4fr_8fr]">
            {/* 输入 — 左栏 */}
            <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
              <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('calculator.inputsTitle')}</p>
              <div className="mt-5 flex flex-col gap-5">
                <div>
                  <Label htmlFor="calc-stack">{t('calculator.stackLabel')}</Label>
                  <Select
                    id="calc-stack"
                    className="mt-2 rounded-none"
                    value={stack}
                    onChange={(e) => setStack(e.target.value as StackOption)}
                  >
                    {STACK_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {t(`calculator.stack.${s}`)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-params">{t('calculator.paramsLabel')}</Label>
                  <Select
                    id="calc-params"
                    className="mt-2 rounded-none"
                    value={paramsBand}
                    onChange={(e) => setParamsBand(e.target.value as CalculatorInput['paramsBand'])}
                  >
                    {PARAM_BANDS.map((p) => (
                      <option key={p} value={p}>
                        {t(`calculator.paramsOpt.${PARAMS_OPT_KEYS[p]}`)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-tokens">{t('calculator.tokensLabel')}</Label>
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
                  <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">{t('calculator.tokensHint')}</p>
                </div>
                <div>
                  <Label htmlFor="calc-concurrency">{t('calculator.concurrencyLabel')}</Label>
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
                  <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">{t('calculator.concurrencyHint')}</p>
                </div>
              </div>
              <p className="mt-6 border-t border-enterprise-border pt-4 font-mono text-xs leading-5 text-enterprise-subtle">
                {t('calculator.privacy')}
              </p>
            </div>

            {/* 输出 — 右栏 */}
            <div className="flex min-w-0 flex-col gap-6">
              {/* 容量档建议 */}
              <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
                <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('calculator.resTitle')}</p>

                {rec.kind === 'package' && rec.band && rec.cards && rec.tier && rec.packagePriceCents != null ? (
                  <>
                    <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
                      <span className="text-2xl font-semibold tracking-tight text-enterprise-text">
                        {rec.band} · {rec.cards} {t('calculator.cardsUnit', { count: rec.cards })} · {tierLabel(rec.tier)}
                      </span>
                      <span className="font-mono text-sm text-enterprise-muted">
                        {t('calculator.priceLabel')} {yuan(rec.packagePriceCents / 100)}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-xs leading-5 text-enterprise-subtle">{t('calculator.priceNote')}</p>

                    <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-enterprise-border pt-4 text-sm">
                      <div>
                        <dt className="font-mono text-xs text-enterprise-subtle">{t('calculator.bandLabel')}</dt>
                        <dd className="mt-0.5 tabular-nums text-enterprise-text">{rec.band}</dd>
                      </div>
                      <div>
                        <dt className="font-mono text-xs text-enterprise-subtle">{t('calculator.weightLabel')}</dt>
                        <dd className="mt-0.5 tabular-nums text-enterprise-text">{rec.weightVramGb} GB</dd>
                      </div>
                      <div>
                        <dt className="font-mono text-xs text-enterprise-subtle">{t('calculator.residentLabel')}</dt>
                        <dd className="mt-0.5 tabular-nums text-enterprise-text">
                          {rec.residentHoursPerDay.toFixed(1)} h/{t('calculator.perDay')}
                        </dd>
                      </div>
                    </dl>

                    {rec.tier !== 'day' && rec.thirtyDayBurstCents != null ? (
                      <div className="mt-5 border-t border-enterprise-border pt-4">
                        <p className="font-mono text-xs text-enterprise-subtle">
                          {t('calculator.burstLabel')} {yuan(rec.thirtyDayBurstCents / 100)}
                        </p>
                        <p className="mt-1 font-mono text-xs text-enterprise-indigo">
                          {t('calculator.saveLabel')} {yuan((rec.thirtyDayBurstCents - rec.packagePriceCents) / 100)}
                        </p>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="mt-4">
                    <p className="text-lg font-medium text-enterprise-text">
                      {rec.kind === 'sales' ? t('calculator.salesTitle') : t('calculator.evalTitle')}
                    </p>
                    <p className="mt-2 text-sm leading-7 text-enterprise-muted">
                      {rec.kind === 'sales' ? t('calculator.salesBody') : t('calculator.evalBody')}
                    </p>
                  </div>
                )}
              </div>

              {/* 迁移工作量 */}
              <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
                <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('calculator.migTitle')}</p>
                <ul className="mt-4 flex flex-col gap-2 text-sm">
                  {migration.legs.map((leg) => (
                    <li key={leg.key} className="flex items-baseline justify-between gap-4">
                      <span className="text-enterprise-muted">{t(`calculator.mig.${leg.key}`)}</span>
                      <span className="tabular-nums text-enterprise-text">
                        {days(leg.minDays)}–{days(leg.maxDays)} {t('calculator.manDay')}
                      </span>
                    </li>
                  ))}
                  <li className="mt-1 flex items-baseline justify-between gap-4 border-t border-enterprise-border pt-3">
                    <span className="font-medium text-enterprise-text">{t('calculator.migTotal')}</span>
                    <span className="tabular-nums font-medium text-enterprise-text">
                      {days(migration.minDays)}–{days(migration.maxDays)} {t('calculator.manDay')}
                    </span>
                  </li>
                </ul>
              </div>

              {/* 自建 vs 我们（同容量，一个月） */}
              {selfHost && monthlyCents != null ? (
                <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-5 sm:p-6">
                  <p className="font-mono text-xs tracking-wide text-enterprise-subtle">{t('calculator.shTitle')}</p>
                  <div className="mt-4 grid grid-cols-2 gap-4 border-b border-enterprise-border pb-4">
                    <div>
                      <p className="font-mono text-xs text-enterprise-subtle">{t('calculator.shTotalLabel')}</p>
                      <p className="mt-1 text-xl font-semibold tabular-nums text-enterprise-text">
                        {yuan(selfHostDisplayTotal)}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-xs text-enterprise-subtle">{t('calculator.oursLabel')}</p>
                      <p className="mt-1 text-xl font-semibold tabular-nums text-enterprise-indigo">{yuan(ourDisplayPrice)}</p>
                    </div>
                  </div>

                  {ratio != null ? (
                    <p className="mt-3 text-sm leading-7 text-enterprise-muted">
                      {t('calculator.ratioNote', { x: ratio.toFixed(1) })}
                    </p>
                  ) : null}

                  {/* 差额 = 显示合计 − 显示包价（与上面两个总计同源自洽）。 */}
                  <p className="mt-3 flex items-baseline justify-between gap-4 border-t border-enterprise-border pt-3 text-sm">
                    <span className="text-enterprise-muted">{t('calculator.differenceLabel')}</span>
                    <span className="shrink-0 font-medium tabular-nums text-enterprise-text">{yuan(differenceCny)}</span>
                  </p>

                  {/* 六项明细与口径脚注收进折叠区（默认收起）：要复算的读者再展开。 */}
                  <details className="group mt-4 border-t border-enterprise-border pt-4">
                    <summary className="flex cursor-pointer list-none items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                      <span className="font-mono text-xs tracking-wide text-enterprise-subtle">
                        {t('calculator.breakdownTitle')}
                      </span>
                      <ChevronDown
                        className="ml-auto h-3.5 w-3.5 text-enterprise-subtle transition-transform group-open:rotate-180 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </summary>

                    <dl className="mt-4 flex flex-col divide-y divide-enterprise-border">
                      {breakdownLines.map((line) => (
                        <div
                          key={line.key}
                          className={cn('flex items-baseline justify-between gap-4 py-2.5', line.derived && 'pl-5')}
                        >
                          <dt className="min-w-0 text-sm text-enterprise-muted">
                            {t(`calculator.sh.${line.key}`)}
                            {line.derived ? (
                              <span className="ml-2 border border-enterprise-border px-1.5 py-0.5 font-mono text-xs text-enterprise-subtle">
                                {t('calculator.shIdleTag')}
                              </span>
                            ) : null}
                            <span className="mt-0.5 block font-mono text-xs text-enterprise-subtle">{shDetail[line.key]}</span>
                          </dt>
                          <dd className="shrink-0 tabular-nums text-sm text-enterprise-text">{yuan(line.cny)}</dd>
                        </div>
                      ))}
                    </dl>

                    <p className="mt-4 border-t border-enterprise-border pt-4 font-mono text-xs leading-5 text-enterprise-subtle">
                      {t('calculator.footnote')}
                    </p>
                  </details>
                </div>
              ) : null}

              {/* 每个裁决都有下一步：超容量 → 项目制（注册停摆时给占位），其余 → 部署/注册
                  （全页单一目标规则，自助与项目制两条线）。 */}
              {rec.kind === 'sales' ? (
                <button type="button" onClick={() => setContactOpen(true)} className={cn(primaryBtn, 'self-start')}>
                  {t('calculator.salesCta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </button>
              ) : user || !AUTH_CLOSED ? (
                <PublicLink
                  to={user ? '/deployments/new' : '/register'}
                  onClick={onSignupCta}
                  className={cn(primaryBtn, 'self-start')}
                >
                  {t('calculator.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
                </PublicLink>
              ) : (
                <span aria-disabled="true" className={cn(closedCtaBtn, 'self-start')}>
                  {t('landing.closedCta')}
                </span>
              )}
            </div>
          </div>
        </main>

        <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-enterprise-border px-4 py-4 font-mono text-xs text-enterprise-subtle sm:px-6">
          <PublicLink to="/" className="text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            {t('calculator.backToLanding')}
          </PublicLink>
          <PublicLink to="/terms" className="text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            {t('landing.footer.terms')}
          </PublicLink>
          <PublicLink to="/privacy" className="text-enterprise-muted hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
            {t('landing.footer.privacy')}
          </PublicLink>
          <span className="ml-auto">{t('landing.footer.copy')}</span>
        </footer>
      </div>
      {/* 超容量裁决（rec.kind === 'sales'）的下一步仍走同一个联系弹窗 —— 落地页那份
          微信/邮箱装置在本页不复刻，只挂组件本身。 */}
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
      <div className="landing-grain" aria-hidden="true" />
    </div>
  )
}
