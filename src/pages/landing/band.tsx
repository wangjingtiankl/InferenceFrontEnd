// 横带渲染器 —— 块 03（闲置与运维）与块 05（验收签字行）共用同一份版式。
//
// 2026-10-16 由 3×4 表格改为横带（实测 390px 视口）：表格 `min-w-[760px]` 在
// 356px 可视宽里溢出 404px，溢出的正是 Togence 那一列 —— 移动端读者只看得见
// 公共 MaaS 列，全部结论要横滑才拿得到。更根本的是容器错配：这一段的任务是
// 「让用户点头」（认领），表格却是核验装置。横带把阅读序改成先认领、再看答案：
// 场景做成每条的头，三种买法竖排在下面，不需要横滑。
//
// 判决（✓/✕）从「读者知道问题之前就宣布结论」退回场景之后。块 03 删掉 MaaS 列
// 之后它只剩两列（自己租卡 / Togence），块 05 的验收行也是两列 —— 两条都由调用
// 方传行进来，`oursIndex` 由调用方给，不再由这一层写死「哪一格是我们」。
import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'

export type BandCell = { kind: 'good' | 'bad'; /** 买法名，i18n 完整键 */ labelKey: string; /** 该买法怎么落，i18n 完整键 */ textKey: string }
export type BandRow = { /** 场景头，i18n 完整键 */ labelKey: string; /** 可选角标（承认这条只对某类读者成立） */ bandTagKey?: string; cells: BandCell[] }

export function CompareBand({ rows, oursIndex }: { rows: ReadonlyArray<BandRow>; oursIndex: number }) {
  const { t } = useTranslation()
  return (
    // max-w-4xl：横带每行只有一句话，拉满 1440px 会在正文右侧留出一大片空洞，
    // 也让行长接近 900px。收到 896px 居中，带子自成一块。
    <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 sm:px-6">
      {rows.map((row) => (
        <div key={row.labelKey} className="min-w-0 border border-enterprise-border bg-enterprise-surface shadow-hairline transition-colors duration-fast hover:border-enterprise-border-strong hover:bg-enterprise-raised">
          {/* 场景 = 这条带子的头。读者先认出自己，再往下看各自的答案。 */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-enterprise-border bg-enterprise-surface-raised px-5 py-4 sm:px-6">
            <p className="text-base font-medium leading-6 text-enterprise-text sm:text-lg">{t(row.labelKey)}</p>
            {row.bandTagKey ? (
              <span className="border border-enterprise-border px-2 py-0.5 font-mono text-[10px] leading-4 text-enterprise-subtle">
                {t(row.bandTagKey)}
              </span>
            ) : null}
          </div>
          <div>
            {row.cells.map((cell, i) => {
              const isOurs = i === oursIndex
              return (
                <div
                  key={cell.textKey}
                  className={`grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 gap-y-1 px-5 py-3.5 sm:grid-cols-[1.25rem_7rem_minmax(0,1fr)] sm:gap-x-4 sm:px-6 ${
                    i === 0 ? '' : 'border-t border-enterprise-border'
                  } ${isOurs ? 'bg-enterprise-indigo/10' : ''}`}
                >
                  {/* 图标跨两行：<sm 时买法名在正文上方，图标不悬空 */}
                  <span className="row-span-2 sm:row-span-1">
                    {cell.kind === 'good' ? (
                      <Check className="h-4 w-4 text-enterprise-success" aria-label="✓" />
                    ) : (
                      <X className="h-4 w-4 text-enterprise-danger" aria-label="✕" />
                    )}
                  </span>
                  <span className={`font-mono text-xs leading-5 ${isOurs ? 'font-medium text-enterprise-text' : 'text-enterprise-subtle'}`}>
                    {t(cell.labelKey)}
                  </span>
                  <span className={`col-start-2 text-sm leading-6 sm:col-start-3 ${isOurs ? 'text-enterprise-text' : 'text-enterprise-muted'}`}>
                    {t(cell.textKey)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
