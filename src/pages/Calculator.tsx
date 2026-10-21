/**
 * /calculator — 公开「算账」页（GH #189，原落地页 06 节）：读者声明一个负载（模型规模 ·
 * 上下文 · 并发）与时长档，并可改自建月租 → 该负载的四档发布价 + 自建月成本（六项明细）
 * + 迁移工作量。
 * **算式纯前端、不取业务数据** —— 控制面的价格端点（`POST /deployments/reserved/quote`）
 * 挂 `requireUser`，未登录的获客面调不到，
 * 发布价因此由后端生成成静态产物（`@/lib/publicRateCard.generated`，真源见
 * `scripts/public-rate-card.ts`）。两处网络例外都不参与任何数字：会话探测
 * （决定 CTA 是「注册」还是「控制台」，与落地页同款）和一次匿名浏览计数
 * （`reportFunnelStep`，读法见 `docs/landing-calculator.md` §5）。
 *
 * 纪律（GH #189 定价裁决 + 2026-10-18 三票裁定 + 2026-10-21 公开面切流）：
 * · 对照基准是**用户自己拼链路的成本**，不是竞品价目表 —— 本页只有「自建」与「我们」两列；
 * · 成本论证只作佐证，不作主张 —— 结论句落在「省心 / 全流程」，不落在「最便宜」；
 * · **倍数句是有条件的**（`MonthlyComparison.ratio` 为 null 就不出现）：自建现金合计低于
 *   同一负载包月发布价的格子上没有这句，也不代之以任何反向陈述；六项明细永远显示，它是这条
 *   条件唯一可核的凭据。判定绑读者当前填的月租，作用域行随之换写法；
 * · **本页不做容量判定**（参数量 / 并发 / 常驻小时三条推导已退役）：「装得下吗」是控制台
 *   预留向导的活（声明需求 → 平台报价），匿名页给不出可核的证；
 * · 价格只走 @/lib/publicRateCard（发布价），内部卡时费率绝不出现；公开面也不出现我们的
 *   档位、卡数与卡型 —— 机器对读者隐身，发布价是**起价**，控制台的报价才是承诺。
 * 假设与口径全在 @/lib/tcoCalculator（唯一复核面）；依据与代价见 `docs/landing-calculator.md`。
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
import { useAuth } from '@/stores/auth'
import { AUTH_CLOSED } from '@/lib/constants'
import { markAcquisitionEntry } from '@/lib/acquisition'
import { reportFunnelStep } from '@/lib/report'
import { Input, Label, Select } from '@/components/ui/input'
import { formatCount, formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_CONCURRENCY_LADDER,
  PUBLIC_CONTEXT_LADDER,
  PUBLIC_SIZE_LADDER,
  PUBLIC_TIER_ORDER,
  type PublicTier,
} from '@/lib/publicRateCard'
import {
  CALC_ASSUMPTIONS,
  estimateMigration,
  monthlyComparison,
  RENT_BASIS,
  RENT_POINT_VALUE_PROVENANCE,
  SELF_HOST_CARD_CLASSES,
  SELF_HOST_CARD_COUNTS,
  STACK_OPTIONS,
  type CalculatorInput,
  type SelfHostCardClass,
  type SelfHostCards,
  type StackOption,
} from '@/lib/tcoCalculator'
import { SectionHeader } from './landing/chrome'
import { closedCtaBtn, primaryBtn, sectionShellPapered, eyebrowLabel, footerLink, navPill } from './landing/shared'
import { cn } from '@/lib/utils'

export function Calculator() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // 公开路径不走 AuthGate 的 refresh()（见 App.tsx:AuthGate），本页自己验一次会话 ——
  // 否则登录用户直连 /calculator 只会看到「注册」而不是「控制台」，页内 CTA 也会错向。
  // 同一个 effect 里记一次浏览：这是本页唯一的上报，纯计数、不参与下面任何数字。
  useEffect(() => {
    void refresh()
    reportFunnelStep('calculator_view')
  }, [refresh])

  useEffect(() => {
    document.title = `${String(t('calculator.title'))} · Togence`
  }, [t])

  const [stack, setStack] = useState<StackOption>('cloud-gpu')
  // 读者声明的负载 —— 三条阶梯就是发布价的量化档（向上取整，公开价不会比实际要的小）。
  const [modelSizeB, setModelSizeB] = useState<number>(7)
  const [contextTokens, setContextTokens] = useState<number>(32768)
  const [peakConcurrency, setPeakConcurrency] = useState<number>(8)
  const [tier, setTier] = useState<PublicTier>('month')
  // 自建侧是**读者自己的机器**：他的卡型、卡数与月租。
  const [cardClass, setCardClass] = useState<SelfHostCardClass>('48GB')
  const [cards, setCards] = useState<SelfHostCards>(1)
  // 月租是唯一可改的数：默认是那一档的公开挂牌点值（来源行常驻在它下面）。换档时重置回新档的
  // 点值 —— 保留上一档改过的数会让「来源行」与输入框说两件事。
  const [rentRaw, setRentRaw] = useState(String(CALC_ASSUMPTIONS.rentCnyPerCardMonth['48GB']))

  const input: CalculatorInput = {
    stack,
    workload: { modelSizeB, contextTokens, peakConcurrency },
    selfHost: { cardClass, cards },
    tier,
    // 空输入框 = 还没填，按点值算（不留一屏 ¥0 的自建现金）
    rentCnyPerCardMonth: rentRaw.trim() === '' ? undefined : Number(rentRaw),
  }

  // 纯算术、无副作用 —— 每次渲染直接算（比 useMemo 更简单，也没有依赖数组可漂移）。
  const { selfHost, packageCents: monthlyCents, tierCents, tierPrices, ratio, rentCnyPerCardMonth } = monthlyComparison(input)
  const migration = estimateMigration(stack)

  const pointValue = CALC_ASSUMPTIONS.rentCnyPerCardMonth[cardClass]
  const rentIsCustom = rentCnyPerCardMonth !== pointValue

  // 归因：渠道仍是 `landing`（ACQUISITION_CHANNELS 是后端枚举，见 ADR-0042 —— 前端不能
  // 自己加一个 'calculator'），用 source slug 把入口面区分出来。
  const onSignupCta = () => {
    if (!user) markAcquisitionEntry('landing', 'calculator')
  }

  // 金额显示一律取整到「元」：分项之和 == 合计、差额 == 合计 − 包价，屏上算术自洽。
  // 取整口径在 @/lib/format（与落地页算账钩子同一函数）。
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

  // 六项明细的口径，逐行取自 CALC_ASSUMPTIONS（假设块是唯一口径来源，读者可复算）。
  const a = CALC_ASSUMPTIONS
  const num = (n: number) => formatCount(n, locale)
  const shDetail: Record<string, string> = {
    rent: t('calculator.shDetail.rent', { cards, rent: num(rentCnyPerCardMonth) }),
    labor: t('calculator.shDetail.labor', { fte: a.opsFte, salary: num(a.loadedEngineerMonthlyCny) }),
    idle: t('calculator.shDetail.idle', { pct: Math.round(a.idleShareOfRent * 100) }),
    driver: t('calculator.shDetail.driver', { days: a.driverMaintenanceManDays, rate: num(a.manDayCny) }),
    incident: t('calculator.shDetail.incident', { days: a.incidentManDays, rate: num(a.manDayCny) }),
    coldStart: t('calculator.shDetail.coldStart', { starts: a.coldStartsPerDay, minutes: a.coldStartMinutes }),
  }

  // 屏上自洽：闲置行是 GPU 月租的拆解（derived），不参与合计；合计 = 各分项取整后之和，
  // 差额 = 显示合计 − 显示包价 —— 两个数都由这里产出，读者按屏幕数字即可复算。
  const selfHostDisplayTotal = selfHost.lines.reduce((sum, line) => (line.derived ? sum : sum + Math.round(line.cny)), 0)
  const ourDisplayPrice = monthlyCents != null ? Math.round(monthlyCents / 100) : 0
  const differenceCny = selfHostDisplayTotal - ourDisplayPrice
  // 明细顺序：GPU 月租 → 其拆解（闲置，缩进子行，不参与合计）→ 其余四项。
  const breakdownLines = [
    ...selfHost.lines.filter((l) => l.key === 'rent'),
    ...selfHost.lines.filter((l) => l.key === 'idle'),
    ...selfHost.lines.filter((l) => l.key !== 'rent' && l.key !== 'idle'),
  ]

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
          </PublicLink>
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageSwitch compact className="hidden sm:inline-flex" />
            <ThemeToggle compact className="hidden sm:inline-flex" />
            {user ? (
              <PublicLink to="/dashboard" className={navPill}>{t('landing.nav.console')}</PublicLink>
            ) : AUTH_CLOSED ? null : (
              <PublicLink to="/register" onClick={onSignupCta} className={navPill}>{t('landing.nav.register')}</PublicLink>
            )}
          </div>
        </header>

        <main id="calculator" aria-labelledby="calc-title" className={sectionShellPapered}>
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
              <p className={eyebrowLabel}>{t('calculator.inputsTitle')}</p>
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
                  <Label htmlFor="calc-model-size">{t('calculator.modelSizeLabel')}</Label>
                  <Select
                    id="calc-model-size"
                    className="mt-2 rounded-none"
                    value={modelSizeB}
                    onChange={(e) => setModelSizeB(Number(e.target.value))}
                  >
                    {PUBLIC_SIZE_LADDER.map((s) => (
                      <option key={s} value={s}>
                        {`${s}B`}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-context">{t('calculator.contextLabel')}</Label>
                  <Select
                    id="calc-context"
                    className="mt-2 rounded-none"
                    value={contextTokens}
                    onChange={(e) => setContextTokens(Number(e.target.value))}
                  >
                    {PUBLIC_CONTEXT_LADDER.map((c) => (
                      <option key={c} value={c}>
                        {`${c / 1024}K`}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-concurrency">{t('calculator.concurrencyLabel')}</Label>
                  <Select
                    id="calc-concurrency"
                    className="mt-2 rounded-none"
                    value={peakConcurrency}
                    onChange={(e) => setPeakConcurrency(Number(e.target.value))}
                  >
                    {PUBLIC_CONCURRENCY_LADDER.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-tier">{t('calculator.tierLabel')}</Label>
                  <Select
                    id="calc-tier"
                    className="mt-2 rounded-none"
                    value={tier}
                    onChange={(e) => setTier(e.target.value as PublicTier)}
                  >
                    {PUBLIC_TIER_ORDER.map((k) => (
                      <option key={k} value={k}>
                        {t(`calculator.tier.${k}`)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-card-class">{t('calculator.selfHostCardLabel')}</Label>
                  <Select
                    id="calc-card-class"
                    className="mt-2 rounded-none"
                    value={cardClass}
                    onChange={(e) => {
                      const next = e.target.value as SelfHostCardClass
                      setCardClass(next)
                      setRentRaw(String(CALC_ASSUMPTIONS.rentCnyPerCardMonth[next]))
                    }}
                  >
                    {SELF_HOST_CARD_CLASSES.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <Label htmlFor="calc-cards">{t('calculator.selfHostCardsLabel')}</Label>
                  <Select
                    id="calc-cards"
                    className="mt-2 rounded-none"
                    value={cards}
                    onChange={(e) => setCards(Number(e.target.value) as SelfHostCards)}
                  >
                    {SELF_HOST_CARD_COUNTS.map((c) => (
                      <option key={c} value={c}>
                        {t('calculator.cardsUnit', { count: c })}
                      </option>
                    ))}
                  </Select>
                </div>
                {/* 自建月租 — 页面上唯一可改的数。破线判定与六项明细都绑这个值，
                    所以它旁边必须站着「这个数从哪来、你可以换成自己的」。 */}
                <div>
                  <Label htmlFor="calc-rent">{t('calculator.rentLabel')}</Label>
                  <Input
                    id="calc-rent"
                    type="number"
                    min={0}
                    step={100}
                    inputMode="numeric"
                    className="mt-2 rounded-none tabular-nums"
                    value={rentRaw}
                    onChange={(e) => setRentRaw(e.target.value)}
                  />
                  <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">{t('calculator.rentHint')}</p>
                  <p className="mt-1.5 font-mono text-xs leading-5 text-enterprise-subtle">
                    {t(`calculator.rentSource.${RENT_BASIS[cardClass]}`, {
                      month: RENT_POINT_VALUE_PROVENANCE.baseMonth,
                      fx: RENT_POINT_VALUE_PROVENANCE.fxCnyPerUsd,
                    })}
                  </p>
                </div>
              </div>
              <p className="mt-6 border-t border-enterprise-border pt-4 font-mono text-xs leading-5 text-enterprise-subtle">
                {t('calculator.privacy')}
              </p>
            </div>

            {/* 输出 — 右栏 */}
            <div className="flex min-w-0 flex-col gap-6">
              {/* 形状与它的四档价 — 时长档由读者自选（页面不再按用量替读者推荐档），
                  所以四档价并列给出，比较面就是这张表。 */}
              <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
                <p className={eyebrowLabel}>{t('calculator.resTitle')}</p>
                <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2">
                  <span className="text-2xl font-semibold tracking-tight text-enterprise-text">
                    {`${modelSizeB}B`} · {`${contextTokens / 1024}K`} · {peakConcurrency} {t('calculator.streamsUnit')} ·{' '}
                    {t(`calculator.tier.${tier}`)}
                  </span>
                  <span className="font-mono text-sm text-enterprise-muted">
                    {/* 装不下的负载不给数，也不写破折号 —— 破折号是死数，读者看不出是装不下
                        还是页面坏了。公开面不猜价：回落「按需报价」，控制台按读者声明的负载报价。 */}
                    {tierCents != null ? (
                      <>
                        {t('calculator.priceLabel')} {yuan(tierCents / 100)}
                      </>
                    ) : (
                      t('calculator.priceUnavailable')
                    )}
                  </span>
                </div>
                <p className="mt-2 font-mono text-xs leading-5 text-enterprise-subtle">
                  {tierCents != null ? t('calculator.priceNote') : t('calculator.priceUnavailableNote')}
                </p>

                {/* 四档价表只在该负载有发布价时出现 —— 装不下时它是一张空表，留着只是空框。 */}
                {tierPrices.length > 0 ? (
                  <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-enterprise-border pt-4 text-sm sm:grid-cols-4">
                    {tierPrices.map((p) => (
                      <div key={p.tier} aria-current={p.tier === tier ? 'true' : undefined}>
                        <dt className="font-mono text-xs text-enterprise-subtle">{t(`calculator.tier.${p.tier}`)}</dt>
                        <dd className="mt-0.5 tabular-nums text-enterprise-text">{yuan(p.cents / 100)}</dd>
                        {p.tier === tier ? (
                          <span className="mt-1 inline-block border border-enterprise-border px-1.5 py-0.5 font-mono text-xs text-enterprise-subtle">
                            {t('calculator.tierPicked')}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>

              {/* 迁移工作量 */}
              <div className="rounded-none border border-enterprise-border bg-enterprise-surface p-5 sm:p-6">
                <p className={eyebrowLabel}>{t('calculator.migTitle')}</p>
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

              {/* 自建 vs 我们（同一负载、同一段时长）—— 读者那一侧永远算得出来；
                  我们这一侧没有发布价时写「按需报价」，不写数（破折号是死数）。 */}
              <div className="rounded-none border border-enterprise-border bg-enterprise-bg p-5 sm:p-6">
                <p className={eyebrowLabel}>{t('calculator.shTitle')}</p>
                <div className="mt-4 grid grid-cols-2 gap-4 border-b border-enterprise-border pb-4">
                  <div>
                    <p className="font-mono text-xs text-enterprise-subtle">{t('calculator.shTotalLabel')}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-enterprise-text">
                      {yuan(selfHostDisplayTotal)}
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-xs text-enterprise-subtle">{t('calculator.oursLabel')}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-enterprise-indigo">
                      {monthlyCents != null ? yuan(ourDisplayPrice) : t('calculator.priceUnavailable')}
                    </p>
                  </div>
                </div>

                {/* 倍数句只在自建现金 ≥ 同负载包月发布价时出现；破线格子不代之以反向陈述 ——
                    两个合计与六项明细都在屏上，读者自己看得到谁贵。作用域行常驻，它说清
                    这句为什么会没有、以及它跟着哪个租金走。 */}
                {ratio != null ? (
                  <p className="mt-3 text-sm leading-7 text-enterprise-muted">
                    {t('calculator.ratioNote', { x: ratio.toFixed(1) })}
                  </p>
                ) : null}
                {/* 没有发布价就没有「这个负载的包月发布价」可谈，作用域行（它谈的是那句话
                    为什么会撤下）也就无处可指 —— 那一栏写「按需报价」，理由在上面的发布价卡。 */}
                {monthlyCents != null ? (
                  <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">
                    {t(rentIsCustom ? 'calculator.conclusionScopeCustom' : 'calculator.conclusionScopeDefault')}
                  </p>
                ) : null}

                {/* 差额随倍数句一起出现：它与倍数是同一条声称的两个形式，
                    破线时印出来就成了「自建更便宜」的反向陈述。 */}
                {ratio != null ? (
                  <p className="mt-3 flex items-baseline justify-between gap-4 border-t border-enterprise-border pt-3 text-sm">
                    <span className="text-enterprise-muted">{t('calculator.differenceLabel')}</span>
                    <span className="shrink-0 font-medium tabular-nums text-enterprise-text">{yuan(differenceCny)}</span>
                  </p>
                ) : null}

                {/* 六项明细与口径脚注收进折叠区（默认收起）：要复算的读者再展开。 */}
                <details className="group mt-4 border-t border-enterprise-border pt-4">
                  <summary className="flex cursor-pointer list-none items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo">
                    <span className={eyebrowLabel}>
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

              {/* 全页单一目标：下一步只有「按这个形状去部署 / 注册」一条。容量够不够由
                  注册后的向导判断（那里有显存拆解可核），本页不再给「超出自助容量」的分流。 */}
              {user || !AUTH_CLOSED ? (
                <PublicLink
                  to={user ? '/deployments?new=1' : '/register'}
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
          <PublicLink to="/" className={footerLink}>
            {t('calculator.backToLanding')}
          </PublicLink>
          <PublicLink to="/terms" className={footerLink}>
            {t('landing.footer.terms')}
          </PublicLink>
          <PublicLink to="/privacy" className={footerLink}>
            {t('landing.footer.privacy')}
          </PublicLink>
          <span className="ml-auto">{t('landing.footer.copy')}</span>
        </footer>
      </div>
      <div className="landing-grain" aria-hidden="true" />
    </div>
  )
}
