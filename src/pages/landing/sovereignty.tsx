// 块 01 `sovereignty`（图号 01）— 你投进来的东西随时能带走；底座权重的字节从不在我们这里。
//
// 块内顺序是判出来的，不能动：先给能取回（正面），再给我们从没存过（反面），
// 最后给三段边界。主权是门不是疑虑 —— 主权这一块是整页钦定的差异化，读者第一个
// 要答的决定就是「我投进来的东西带得走吗」，所以它是块首句而不是脚注。
//
// ⚠ 三条纪律（docs/landing-rewrite-brief.md §2.3 块 01）：
//   · 不得出现「上传 / 拖入权重」类动词（规则 7 的对称错误）；
//   · 不得写「永久」「一定」这类不可兑现的承诺；
//   · 不得复述 h1 的分工 —— h1 已经把「谁干哪件」说完。
import { useTranslation } from 'react-i18next'
import { Download, ShieldCheck } from 'lucide-react'
import { SectionHeader } from './chrome'
import { sectionIndex } from './content'
import { sectionShellPapered } from './shared'

export function SovereigntySection() {
  const { t } = useTranslation()
  return (
    <section id="sovereignty" aria-labelledby="sovereignty-title" className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.sovereignty.eyebrow'))}
          index={sectionIndex('sovereignty')}
          title={String(t('landing.sovereignty.title'))}
          align="left"
          titleId="sovereignty-title"
        />
      </div>
      <div className="mx-auto mt-16 max-w-4xl px-4 sm:px-6">
        {/* 两行一正一反 —— 同一件事的两面并排放，读者一眼看到「带得走的」与「没存过的」。 */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col rounded-none border border-enterprise-border bg-enterprise-surface p-6 shadow-hairline">
            <span className="inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
              <Download className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="mt-4 text-base leading-7 text-enterprise-text">{t('landing.sovereignty.retrieval')}</p>
          </div>
          <div className="flex min-w-0 flex-col rounded-none border border-enterprise-border bg-enterprise-surface p-6 shadow-hairline">
            <span className="inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="mt-4 text-base leading-7 text-enterprise-text">{t('landing.sovereignty.noStore')}</p>
          </div>
        </div>
        {/* 条款三段 —— 「除了你自己，没人拿它去训练别人的模型」→ 零留存 → 只留计量与排障数字。
            2026-10-18 由旧「托管流量过我们的网 / 私有化不出你的边界 / 完全不经过
            我们的形态尚未提供」改判：那条免责以自贬收尾（读者读到的是我们缺一形态），
            「prompt 与补全」是协议词；旧首段的「公共模型」没有指称对象（共享目录随
            ADR-0046 退役），「互相隔离」是应有之物、不是卖点。首段只留买方真会问的
            那一条：我的数据会不会被拿去训练别人；**不得再加码成「没人知道」**——
            运维与排障路径上有人工访问，且那是第二段「不留存」管的事。零留存有据
            （后端 `architecture.md` §12 第 3 条 + `access-log.ts` 无请求体）。
            `whitespace-pre-line` 保三段换行，删的是形容词不是限定词（规则 4 + 规则 10）。
            私有化那条流量边界仍在块 05（`paths.comp1` 徽章 + `paths.b4`），本块不复述
            （规则 3）。 */}
        <p className="mt-3 whitespace-pre-line border border-enterprise-border bg-enterprise-bg p-6 text-sm leading-7 text-enterprise-muted">
          {t('landing.sovereignty.boundary')}
        </p>
      </div>
    </section>
  )
}
