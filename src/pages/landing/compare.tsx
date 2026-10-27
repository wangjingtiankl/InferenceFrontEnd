// 块 03 `compare`（图号 03）— 省下来的是运维，不是设备成本。
//
// 从三行降到一行：数据边界那一行不迁移（主张归块 01 的三段边界，对照位再复述一遍
// 就是第三处），验收签字行迁到块 05。公共 MaaS 列整列删 —— 那是一个能力不等价的
// 伪比较；它那格标 ✓「无闲置、免运维」与紧邻的倍数并排，连读即违规。
//
// **这一行为什么不再拿闲置当轴（2026-10-18）**：块 04 的包天/包周/包月/包季是预付一价，
// 期内常驻保温（`keepWarm`，openapi ADR-0041），租户侧不存在「端点空闲归零」——
// 唯一会缩容到零的 metered 路径是 operator-only。所以闲置那笔设备钱在两列都是同一笔
// 不可压缩的支出，我们那格的包价还高于读者自己那套的月成本。拿它当对比轴等于宣布
// 「我们赢了」，而实际差额几乎全在运维人力（算账盒的 `opsShare` 就是这个数）。轴因此
// 换成运维与全含价。「闲置那天也在价里」必须留在 ours 那格（docs/landing-copy.md §2.5
// 第一条）——它现在是全含价的组成部分，不是这一行的卖点。
//
// 算账盒整体落在这里（07 §8 覆盖旧块表两格）：对照与它的钱在同一块，读者不用跨屏
// 合成。盒子与 /calculator 的价格面同形是有意的 —— 两块读同一份包价数据，构造上
// 不可能分叉，**下一个 session 看到「重复」不许删一处**。
//
// ⚠ 倍数句（`calculator.ratioNote`）是有条件的：只在自建现金合计 ≥ 同一负载的包月
// 发布价时出现，判定绑当前输入的月租；破线格子上不出现，也不代之以任何反向陈述。
// 破线所需月租不印在页面上——读者用屏上的数自己算得出。六项明细永远在 /calculator。
import { useTranslation } from 'react-i18next'
import { Calculator as CalculatorIcon } from 'lucide-react'
import { PublicLink } from '@/components/PublicLink'
import { formatCnyWhole } from '@/lib/format'
import { estimateMigration, monthlyComparison, type CalculatorInput } from '@/lib/tcoCalculator'
import { CompareBand, type BandRow } from './band'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import { CALC_ENTRY_STATE, eyebrowLabel, onCalcEntryClick, secondaryBtn, sectionShell } from './shared'

// 算账盒的示例账 —— 与 /calculator 用的是同一个负载，派生走同一个
// monthlyComparison（公式不在这里重落一次）。**框定它的是一个声明的负载**：公开面
// 不再让读者选机器（档位 / 卡数 / 卡型全部退役，ADR-0052 §公开面），读者只声明
// 「这个规模的模型、这个上下文、这个并发」。窗口固定「月」，与 ratioNote 同口径。
//
// 负载取 13B · 8K · 8 并发：发布价目表里这一档**有价**（平台背得动这一档负载，
// ADR-0074），所以盒子里有平台这一侧的钱可对照；之前那个 7B 落在一个没有实测的
// 规格档上，盒子的价格行会整行消失。
//
// 自建侧同样不带机器形态（2026-10-24）：只有**一个数** —— 读者自己那套每月要花多少。
// 这里的 3,000 是一个示例账的设备月成本（一个可复算的示例值，口径见
// docs/landing-calculator.md §2），读者在 /calculator 里换成自己的数。
const HOOK_EXAMPLE: CalculatorInput = {
  stack: 'cloud-self',
  workload: { modelSizeB: 13, contextTokens: 8192, peakConcurrency: 8 },
  selfHost: { machineMonthlyCny: 3000 },
  tier: 'month',
}

// 一条横带。oursIndex=1：自己搭一套在前、Togence 在后（MaaS 列已删，索引不再写死
// 「第 3 格」——渲染器由调用方给 oursIndex）。
const ROWS: ReadonlyArray<BandRow> = [
  {
    labelKey: 'landing.compare.rowOpsAllIn',
    cells: [
      { kind: 'bad', labelKey: 'landing.compare.colSelf', textKey: 'landing.compare.self.ops' },
      { kind: 'good', labelKey: 'landing.compare.colTogence', textKey: 'landing.compare.ours.ops' },
    ],
  },
]

export function CompareSection() {
  const { t, i18n } = useTranslation()
  const locale = (i18n.language ?? 'zh').startsWith('zh') ? 'zh' : 'en'
  const yuan = (cny: number) => formatCnyWhole(cny, { locale })
  const hook = monthlyComparison(HOOK_EXAMPLE)
  // 「省麻烦」的可验证形式：自建那笔现金里，真正是**人的时间**的部分。口径与百分比
  // 由计算层一处算出（`SelfHostEstimate.opsCny` / `.opsSharePct`），本页只读不算
  // —— 算账公开面的纪律是「只派生、不重落公式」，同一个数不能在页面上出现两份算法。
  const opsShare = hook.selfHost ? { cny: yuan(hook.selfHost.opsCny), pct: hook.selfHost.opsSharePct } : null
  const migration = estimateMigration(HOOK_EXAMPLE.stack)
  const days = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))
  const hookRow =
    hook.tierCents != null
      ? {
          cap: `${HOOK_EXAMPLE.workload.modelSizeB}B · ${HOOK_EXAMPLE.workload.contextTokens / 1024}K · ${HOOK_EXAMPLE.workload.peakConcurrency} ${t('calculator.streamsUnit')} · ${t('calculator.tier.month')}`,
          price: yuan(hook.tierCents / 100),
        }
      : null
  return (
    <section id="compare" aria-labelledby="compare-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        {/* 无副标题：标题已把决定命名完（谁扛），下面的横带与盒子自己扛得住。标题
            不复述行数 —— 行数一改，复述行数的标题立刻变假。 */}
        <SectionHeader
          eyebrow={String(t('landing.compare.eyebrow'))}
          index={sectionIndex('compare')}
          title={String(t('landing.compare.title'))}
          titleId="compare-title"
        />
      </div>
      <div className="mt-16">
        <CompareBand rows={ROWS} oursIndex={1} />
      </div>
      {/* 算账盒 — 四行（包下来的价 / 人的时间 / 倍数 / 人日）+ 一行作用域。明细与口径
          折叠区都在 /calculator，本页不重复论证；数字来自 monthlyComparison，与计算器页
          同一派生面。 */}
      <div className="mx-auto mt-6 max-w-4xl px-4 sm:px-6">
        <div className="rounded-control border border-enterprise-border bg-enterprise-bg p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-surface text-enterprise-indigo">
              <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className={eyebrowLabel}>{t('landing.compare.calcHook.caption')}</p>
              {hookRow ? (
                <>
                  <p className="group mt-2 font-mono text-xs leading-5 text-enterprise-muted">
                    {t('landing.compare.calcHook.example')}{' '}
                    <span className="tabular-nums text-enterprise-text">{hookRow.cap}</span>{' '}
                    <span aria-hidden="true" className="landing-chev">→</span>{' '}
                    <span className="tabular-nums text-enterprise-text">{hookRow.price}</span>
                  </p>
                  {/* 倍数句有条件：ratio === null（自建现金 < 同容量包月价）时不渲染，
                      也不代之以任何反向陈述。条件与算账器同一处判。 */}
                  {hook.ratio != null ? (
                    <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                      {t('calculator.ratioNote', { x: hook.ratio.toFixed(1) })}
                    </p>
                  ) : null}
                  {opsShare ? (
                    <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                      {t('landing.compare.calcHook.opsShare', { cny: opsShare.cny, pct: opsShare.pct })}
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm leading-6 text-enterprise-muted">
                    {t('landing.compare.calcHook.migration', {
                      stack: t(`calculator.stack.${HOOK_EXAMPLE.stack}`),
                      days: `${days(migration.minDays)}–${days(migration.maxDays)}`,
                      unit: t('calculator.manDay'),
                    })}
                  </p>
                </>
              ) : null}
              {/* 作用域随盒子走 —— 倍数不许被读成「比公共 API 便宜」。 */}
              <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.compare.calcHook.scope')}</p>
              <PublicLink
                to="/calculator"
                state={CALC_ENTRY_STATE}
                onClick={onCalcEntryClick('calculator_click_pricing')}
                className={`${secondaryBtn} group mt-4`}
              >
                {t('landing.compare.calcHook.cta')} <span aria-hidden="true" className="landing-chev ml-1">→</span>
              </PublicLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
