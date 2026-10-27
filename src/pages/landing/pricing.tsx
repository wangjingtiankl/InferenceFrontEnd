// 块 04 `pricing`（图号 04）— 模型规模 × 四种时长，先看到价格再决定。
//
// 行是**读者声明的负载**（规格区间），时长档由读者自己选；格子里是平台自己发布的
// 全含价。档位、卡数、卡型、费率一个都不出现 —— 机器对读者隐身（ADR-0052 §公开面）：
// 公开面能给的只是「你声明这个负载，起价是这个」，承诺由控制台的报价给。
//
// 取值规则：`publicSizeIntervals()`（读 `@/lib/publicRateCard` —— 后端生成的费率卡产物，
// 真源 `scripts/public-rate-card.ts`），显示走 `formatCnyWhole`（屏上自洽的那一支，
// 与 /calculator 共用同一取整口径）。页面上不再有手写价格文案 —— 改价只改后端费率卡
// 一处，落地页与 /calculator 读同一份数据，构造上不可能分叉。
//
// **一次只显示一个时长档**（2026-10-21 改判）：5×4 的矩阵把 20 个价格同时摊在屏上，
// 读者要自己在格子里找「我的规模落在哪一行、这个时长多少钱」；屏上数字是这一块被
// 抱怨过的地方。现在时长是读者点的一档（tablist），屏上只剩 5 个价格 —— 一列规格、
// 一列价格，四个时长一个都不丢。
//
// **行是「规格区间」不是「每一档」**：阶梯上八档模型规模按价类发布，0.5B / 1B / 3B 落在
// 同一个价类，逐档列出来就是三行一模一样的数字（读者看到的是表格在重复自己）。
// `publicSizeIntervals()` 把相邻同价档并成一个区间，标签取区间上界（`≤3B`）——
// 区间内任何规格的公开价都等于这一行，所以这一行对区间内每一个规格都成立。
//
// 表里的价有一个明写的假设：上下文 32K、并发 8（`PUBLIC_TABLE_ASSUMPTION`）。
// 读者换一个上下文或并发，进 /calculator 算 —— 那一页与本页同源同算式。
// **这条假设写在表头**（价目行之上，`TierPriceList`）：读者自上而下读，先看见数再读
// 口径就晚了。首屏那个起价（`publicStartingPrices()`，全体价类的最小值）与表里这一列
// 不是同一点 —— 首屏按最轻负载算，表里按 32K/8 算，读者并读时会当成一个矛盾
// （gh #63 第 2 问，2026-10-25 决定：首屏保留全卡最小，表头写清口径）。
import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Users } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import {
  PUBLIC_RATE_CARD_PUBLISHED_AT,
  PUBLIC_TABLE_ASSUMPTION,
  PUBLIC_TIER_ORDER,
  publicSizeIntervals,
  publicStartingWorkload,
  type PublicTier,
  type PublicTierPrice,
} from '@/lib/publicRateCard'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import {
  cardCls,
  closedCtaBtn,
  eyebrowLabel,
  primaryBtn,
  sectionShellPapered,
  tierSegment,
  tierSegmentActive,
  tierTrack,
  usePrimaryCta,
} from './shared'

/** 一个价目格的单价（CNY）—— 费率卡的读法只有这一处，价目面按它渲染。 */
function cellPrice(prices: PublicTierPrice[], tier: PublicTier): number | null {
  const cents = prices.find((p) => p.tier === tier)?.cents
  return cents === undefined ? null : cents / 100
}

/**
 * 价目表的默认时长档 —— **包天**。
 *
 * 公开价是起价，四档里包天是最低的一档，所以默认态是最低的那一档：它不给任何更长
 * 承诺的暗示，也不标「推荐」（时长由读者自选，表是输出不是建议项）。四档一样可达，
 * 换个默认档只是改这一行。
 */
const DEFAULT_TIER: PublicTier = 'day'

/**
 * 价目表 —— 规格区间 × 时长档，**一次只显示一个时长档**。
 *
 * 读者先选时长（tablist），再读自己的规模落在哪一行：屏上 5 个价格，一列规格、
 * 一列价格。四个时长一个都不丢，只是同一时刻只摊开一档 —— 5×4 矩阵一次摊 20 个
 * 价格，读者要在格子里自己找「我的规模落在哪一行、这个时长多少钱」。
 *
 * 一行 = 一个规格区间（相邻同价档合并，标签取上界）：区间内任何规格的公开价都等于
 * 这一行，所以这一行对区间内每一个规格都成立。
 *
 * 时长档是 tablist（不是四个 radio）：切换的是「下面这份价目在看哪一档」，面板随
 * 选中档变。键盘按左右/上下换档、Home/End 到头尾，焦点跟着选中态走。
 */
function TierPriceList() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const [tier, setTier] = useState<PublicTier>(DEFAULT_TIER)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const intervals = publicSizeIntervals()
  // 首屏那个起价买的是哪个声明负载 —— 表头的口径句把它点名（gh #72），数字从费率卡
  // 现算，不在这里写死。
  const starting = publicStartingWorkload()

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = PUBLIC_TIER_ORDER.length - 1
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = index === last ? 0 : index + 1
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = index === 0 ? last : index - 1
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = last
    if (nextIndex === null) return
    event.preventDefault()
    const next = PUBLIC_TIER_ORDER[nextIndex]
    if (!next) return
    setTier(next)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <>
      {/* 假设负载写在**表头**（价目行之上）：读者是自上而下读的 —— 先看见数再读口径，
          「≤13B 那一行」已经被当成了「任何上下文的价」，再补一句就晚了。2026-10-25
          决定（gh #63 第 2 问）：首屏保留全卡最小（¥112），表头把两处口径写清 ——
          表里这一列按 32K 上下文 / 8 并发算，首屏那个数按最轻负载算，两者不是同一点。
          起价那个点再由 `publicStartingWorkload()` 点名到三个数（gh #72）——「最轻」
          如果不可报，读者就没法把 ¥112 和这一行对上。 */}
      <p className="mb-1 font-mono text-xs leading-5 text-enterprise-subtle">
        {t('landing.pricing.assumptionNote', {
          context: `${PUBLIC_TABLE_ASSUMPTION.contextTokens / 1024}K`,
          concurrency: PUBLIC_TABLE_ASSUMPTION.peakConcurrency,
          // 「最轻的负载」必须点名到可报价的三个数，否则首屏的 ¥112 与这一行的
          // ¥225 看起来是两个矛盾的价（gh #72：读者找不到哪条配置买得到 ¥112）。
          starting:
            starting === null
              ? ''
              : String(
                  t('landing.pricing.startingWorkload', {
                    size: starting.modelSizeB,
                    context: `${starting.contextTokens / 1024}K`,
                    concurrency: starting.peakConcurrency,
                  }),
                ),
        })}
      </p>
      {/* 这一代价格是哪天发布的（生成物自带，内容不变则日期不变）—— 读者看到的是
          缓存里的那一代页面，没有这个日期就分不出自己看的是不是现价（gh #63-③）。 */}
      <p className="mb-3 font-mono text-xs leading-5 text-enterprise-subtle">
        {t('landing.pricing.publishedAt', { date: PUBLIC_RATE_CARD_PUBLISHED_AT })}
      </p>
      <div role="tablist" aria-label={String(t('landing.pricing.tierPicker'))} className={tierTrack}>
        {PUBLIC_TIER_ORDER.map((option, index) => {
          const selected = option === tier
          return (
            <button
              key={option}
              ref={(node) => {
                tabRefs.current[index] = node
              }}
              type="button"
              role="tab"
              id={`pricing-tier-${option}`}
              aria-selected={selected}
              aria-controls="pricing-price-list"
              tabIndex={selected ? 0 : -1}
              className={selected ? tierSegmentActive : tierSegment}
              onClick={() => setTier(option)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              {String(t(`landing.pricing.tier.${option}`))}
            </button>
          )
        })}
      </div>

      {/* 价目 — 数字是这一块的主角：价格比规格大一号、等宽对齐成一列，标签退到次级
          灰。行间一条发丝线，不画竖线（竖线是电子表格的记号）；规格与价之间用引导点
          连成一行 —— 目录式的读法，读者扫到哪一档都能顺着点到价。 */}
      <div role="tabpanel" id="pricing-price-list" aria-labelledby={`pricing-tier-${tier}`} className="mt-7">
        <ul>
          {intervals.map((interval, index) => {
            const price = cellPrice(interval.prices, tier)
            return (
              <li
                key={interval.maxSizeB}
                className={`flex items-baseline gap-4 py-3 ${index === 0 ? '' : 'border-t border-enterprise-border'}`}
              >
                <span className="font-mono text-sm text-enterprise-muted">{`≤${interval.maxSizeB}B`}</span>
                <span
                  aria-hidden="true"
                  className="min-w-4 flex-1 translate-y-1 border-b border-dotted border-enterprise-border-strong"
                />
                {price === null ? (
                  // 这一档没有发布价时不写「—」：破折号是死数，读者看不出是装不下还是
                  // 页面坏了。公开面不猜价，回落到「按需报价」（控制台按读者声明的负载报价）。
                  <span className="font-mono text-sm text-enterprise-subtle">{String(t('landing.pricing.onDemand'))}</span>
                ) : (
                  <>
                    {/* 读屏时这一格是「包天 ¥225」而不是孤零零一个数 —— 时长档是
                        这一列的含义，不写出来就只剩一个金额。 */}
                    <span className="sr-only">{String(t(`landing.pricing.tier.${tier}`))} </span>
                    {/* key 换档即重挂载，motion-fade 于是重放一次淡入：价格换档是可见的
                        过渡，不是数字被就地替换。 */}
                    <span
                      key={tier}
                      className="motion-fade font-mono text-lg font-medium tabular-nums text-enterprise-text sm:text-xl"
                    >
                      {formatCnyWhole(price, { locale })}
                    </span>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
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
  const { t } = useTranslation()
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
      <div className="mx-auto mt-16 max-w-4xl px-4 sm:px-6">
        {/* 块 04 的版面 = 左「包时（带价）」右「按次（带形态）」两栏。价目卡按内容
            定宽，不跟整列（848）走：5 行价目摊在 800 宽的卡里，规格与价之间要拉
            600px 的引导点，那一带只剩空白；收窄之后引导点是一条短连线，价目读起来
            才是一张菜单而不是一张表。**空出来的两侧由按次两卡补上** —— 价目卡
            独占一列，两边不再空着，两种买法也一眼分得开（块 02 的两行卡阵是同一种
            排法）。 */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 价目表 — 行 = 规格区间（相邻同价档合并，`publicSizeIntervals`），时长档由
              读者自己选。卡是一个**价目菜单**：上头是时长档切换，中间是价目行（引导点
              把规格与价连成一行），底下一条发丝线是三条口径。口径是「这些价怎么读」的
              限定，不是与价并列的第二组信息，所以贴在卡底而不是浮在价目旁边。 */}
          <div className={cardCls + ' p-5 sm:p-6 lg:col-start-1 lg:row-start-1'}>
            <TierPriceList />
            {/* 两条口径 —— 「包天价就是闲置那天的价」是 §2.5 第一条的连读防线：读者
                把这一块与块 03 那格并读时，不许推出「我们没有闲置成本」。假设负载
                （32K 上下文 / 8 并发）不写明，读者会把「≤13B 那一行」当成任何上下文的
                价 —— 它现在写在**表头**（价目行之上，见 `TierPriceList`），因为读者是
                自上而下读的：先看见数再读口径就晚了。 */}
            <div className="mt-6 space-y-2 border-t border-enterprise-border pt-5">
              <p className="font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.tableNote')}</p>
              <p className="font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.pricing.tierNote')}</p>
            </div>
          </div>

          {/* 按次两卡 — ADR-0049 定的是形态，rate 与 floor 仍是待定决定，ADR-0050 的
              评测档位表今日按设计为空。所以卡上不给任何金额，只给形态与可核字段。
              「锁定报价、只为交付付费、包时端点内训练免计量」后端已定但 UI 未接，
              写上即虚假声称。lg 起竖排在右栏并跨两行（宽度与今天的并排版一致，412）；
              窄屏回落成一列，顺序仍是价目 → 按次 → 条款 → CTA。 */}
          <div className="grid content-start gap-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <PerUseCard cardKey="training" />
            <PerUseCard cardKey="eval" />
          </div>

          {/* 左栏下半 = 条款与 CTA。条款说的是这个价（锁价、按次账单核法、对公开票），
              CTA 是这个价的下一步动作：两者跟着价目卡走，离价目卡越近越读得到；右栏
              那张空白也正好由它们填上。窄屏时它们落回价目与按次之后 —— CTA 紧邻
              下面的邀请条（单一目标规则）。 */}
          <div className="lg:col-start-1 lg:row-start-2">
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
          </div>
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
