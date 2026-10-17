// 中段 sections — proof(用例目录) / how(四步链) / features(bento) / compare(三横带)
// / internal(内部团队) / delivery(企业交付)。从 Landing.tsx 拆出（#37）。
//
// 图号 01–09（2026-10-16 两轮改序）：
//   ① compare 问题命名 → how 流程 → features 功能 → proof 实证 → pricing 价格
//      → delivery 项目制交付 → faq → cta（旧序 delivery 排在 01，gh #201 按买方三问排的；
//      代价是首屏卖自助产品、第二屏接项目制采购，产品本体要到第 5 屏才出现）。
//   ② 插入 internal（05）并把 pricing/delivery/faq/cta 顺延到 06/07/08/09。
//      起因是 ICP 审计：全页 12 处身份点名全落在交付团队，内部团队（backend ICP B）无落点，
//      且 compare 第 3 条「客户签字」与 delivery 段对 B 完全失效——不是份额小，是内容错。
//      product.md §5 明写 C/C′ 是**渠道形态不是客户**，页面不该把它当客户对话。

import { Fragment, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Check,
  Code2,
  Copy,
  Database,
  FileCheck2,
  GraduationCap,
  MessageCircle,
  QrCode,
  Receipt,
  Rocket,
  ScanSearch,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { RevealGrid, SectionHeader } from './chrome'
import { UseCaseDirectory } from './UseCaseDirectory'
import { TILE_STRIPS } from './strips'
import { GPU_TIERS, VERSION_ROWS, sectionIndex } from './content'
import { cardCls, sectionShell, sectionShellPapered, tileIcon } from './shared'

// key = 内容键（i18n 后缀 landing.features.NN，语义固定，同时是 TILE_STRIPS 的查表键）。
// 瓦片自身不再编号：版面序号只留在分节头（01–08）。
type Feature = { key: string; title: string; desc: string; icon?: LucideIcon; large?: boolean }

// 三种买法的列名，按 COMPARE_ROWS 里每个 cells 的下标取（0=公共 MaaS 1=自己租卡 2=Togence）
const COMPARE_COLS = ['colMaaS', 'colSelf', 'colTogence'] as const

type CompareCellKind = 'good' | 'bad'
// bandTag 只挂在第 3 条：数据边界与闲置运维对 A2/B/C 全都成立，只有「签字」那一条
// 预设了读者有个要交付的客户。挂标签是承认这一点（§1 主张分配表），不是把它藏起来。
const COMPARE_ROWS: ReadonlyArray<{ labelKey: string; bandTag?: string; cells: ReadonlyArray<{ kind: CompareCellKind; key: string }> }> = [
  {
    labelKey: 'rowData',
    cells: [
      { kind: 'bad', key: 'cellDM' },
      { kind: 'good', key: 'cellDS' },
      { kind: 'good', key: 'cellDT' },
    ],
  },
  {
    labelKey: 'rowIdleOps',
    cells: [
      { kind: 'good', key: 'cellIOM' },
      { kind: 'bad', key: 'cellIOS' },
      { kind: 'good', key: 'cellIOT' },
    ],
  },
  {
    labelKey: 'rowAccept',
    bandTag: 'bandProject',
    cells: [
      { kind: 'bad', key: 'cellAM' },
      { kind: 'bad', key: 'cellAS' },
      { kind: 'good', key: 'cellAT' },
    ],
  },
]

// 使用方式四步 — 流程词汇与控制台一致（上传/版本 → 检测/选型 → 部署/调用 → 训练/评测）。
const HOW_STEPS: ReadonlyArray<{ icon: LucideIcon; titleKey: string; descKey: string }> = [
  { icon: Upload, titleKey: 's1Title', descKey: 's1Desc' },
  { icon: ScanSearch, titleKey: 's2Title', descKey: 's2Desc' },
  { icon: Rocket, titleKey: 's3Title', descKey: 's3Desc' },
  { icon: GraduationCap, titleKey: 's4Title', descKey: 's4Desc' },
]

// 交付段 bullets 图标 — 验收证据 / 按项目计费 / 发票结算 / 私有化许可。
// b2 排在首位（2026-10-16）：C/C′ 渠道买的不是服务，是能直接交给终端客户的验收件
// （backend docs/product.md §5 GTM）。原来 b1/b3 打头、b2 当第三条配角，把购买理由说反了。
const DELIVERY_BULLETS: ReadonlyArray<{ icon: LucideIcon; key: string }> = [
  { icon: FileCheck2, key: 'b2' },
  { icon: Wallet, key: 'b1' },
  { icon: Receipt, key: 'b3' },
  { icon: Server, key: 'b4' },
]

// 全页格子统一「完整边框卡 + shadow-hairline 微影 + hover 亮框」— 微影与 hero/CTA 演示卡同款
// （1px 描边 + 2px 投影，图纸语言内唯一许可的立体感来源），不再混用开口发丝格

// 证明位 → 用例目录（轮替形态）
// 不引述任何人：目录项 = 行业标签 + 任务名，详情卡 = 场景 + 一句过程 +
// mono 脚注「拿到手 · 产物」，全部对应产品既有流程。ICP 在场景里完成身份匹配
// ——用例替代了客户带的工作。六条同构卡改为 左目录/右详情 自动轮替（桌面目录
// 竖排、窄屏横滑胶囊）：自动切换、悬停暂停、可点击，reduced-motion 只留点击
export function ProofSection() {
  const { t } = useTranslation()
  return (
    <section id="proof" aria-labelledby="proof-title" className={sectionShellPapered}>
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.proof.eyebrow'))}
          index={sectionIndex('proof')}
          title={String(t('landing.proof.title'))}
          subtitle={String(t('landing.proof.subtitle'))}
          align="left"
          titleId="proof-title"
        />
      </div>
      <div className="px-4 sm:px-6">
        <UseCaseDirectory />
      </div>
    </section>
  )
}

// 使用方式：四步
export function HowSection() {
  const { t } = useTranslation()
  return (
    <section id="how" aria-labelledby="how-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.how.eyebrow'))}
          index={sectionIndex('how')}
          title={String(t('landing.how.title'))}
          subtitle={String(t('landing.how.subtitle'))}
          titleId="how-title"
        />
      </div>
      {/* 链条布局 — 卡片间显式箭头表达"一条链"（标题的同一句视觉话），桌面 → 竖排 ↓；
          边框卡与相邻 proof/features 的发丝格区分开，打破通铺网格的连续感 */}
      <RevealGrid className="mt-16 flex flex-col gap-3 px-4 sm:px-6 lg:flex-row lg:items-stretch lg:gap-0">
        {HOW_STEPS.map((s, i) => {
          const Icon = s.icon
          return (
            <Fragment key={s.titleKey}>
              <div className={`${cardCls} min-w-0 flex-1 p-6`}>
                <div className="flex items-center justify-between">
                  <span className={tileIcon}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-xs tabular-nums text-enterprise-indigo">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="mt-4 font-serif text-lg leading-tight tracking-tight text-enterprise-text">{t(`landing.how.${s.titleKey}`)}</h3>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t(`landing.how.${s.descKey}`)}</p>
              </div>
              {i < HOW_STEPS.length - 1 ? (
                <div aria-hidden="true" className="group flex items-center justify-center px-1 text-enterprise-indigo lg:px-2">
                  {/* 显隐归外层、动画类归内层 —— .landing-chev 的 display:inline-block 与 .hidden 同特异性但声明更晚，
                      放同一元素会盖掉 hidden，手机上 →↓ 同显 */}
                  <span className="hidden lg:inline"><span className="landing-chev text-lg leading-none">→</span></span>
                  <span className="text-lg leading-none lg:hidden">↓</span>
                </div>
              ) : null}
            </Fragment>
          )
        })}
      </RevealGrid>
    </section>
  )
}

// 功能（bento：两大真实 UI 瓦片 + 四小瓦片）
// 环境层：制图坐标纸（landing-paper，底纸规则的唯一纹理，暗浅同纸）
export function FeaturesSection() {
  const { t } = useTranslation()
  const FEATURES: ReadonlyArray<Feature> = useMemo(
    () => [
      { key: '01', title: t('landing.features.01.title'), desc: t('landing.features.01.desc'), icon: Database },
      { key: '04', title: t('landing.features.04.title'), desc: t('landing.features.04.desc'), icon: Code2 },
      { key: '05', title: t('landing.features.05.title'), desc: t('landing.features.05.desc'), icon: Zap },
      { key: '06', title: t('landing.features.06.title'), desc: t('landing.features.06.desc'), icon: SlidersHorizontal },
    ],
    [t],
  )
  return (
    <section id="features" aria-labelledby="features-title" className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.features.eyebrow'))}
          index={sectionIndex('features')}
          title={String(t('landing.features.title'))}
          titleId="features-title"
        />
      </div>
      <RevealGrid className="mt-16 grid gap-6 px-4 sm:px-6 lg:grid-cols-2">
        {/* 大瓦片 A — features.02「自动选对配置」：卡型 × 相对成本条（相对宽度 ∝ 目录单价） */}
        <div className={cardCls + ' p-6 sm:p-8'}>
          <h3 className="font-serif font-medium text-2xl leading-tight tracking-tight text-enterprise-text">{t('landing.features.02.title')}</h3>
          <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t('landing.features.02.desc')}</p>
          <div className="mt-6 rounded-control border border-enterprise-border bg-enterprise-bg p-4">
            <div className="flex items-center justify-between text-xs text-enterprise-subtle">
              <span className="font-medium">{t('landing.bento.gpuCaption')}</span>
              <span className="font-mono">sizing/plan · {t('landing.bento.demoNote')}</span>
            </div>
            <div className="mt-3 flex flex-col gap-2.5">
              {GPU_TIERS.map((g) => (
                <div key={g.id} className="flex items-center gap-3">
                  <span className={`w-20 shrink-0 font-mono text-xs ${g.valuePick ? 'font-semibold text-enterprise-text' : 'text-enterprise-muted'}`}>{g.id}</span>
                  <span className="h-1.5 min-w-0 flex-1 overflow-hidden bg-enterprise-surface-raised">
                    <span className={`block h-full ${g.valuePick ? 'bg-enterprise-success' : 'bg-enterprise-indigo'}`} style={{ width: `${g.bar}%` }} />
                  </span>
                  {g.valuePick ? (
                    <span className="shrink-0 border border-enterprise-indigo px-2 py-0.5 font-mono text-xs text-enterprise-indigo">{t('landing.bento.gpuValueBadge')}</span>
                  ) : (
                    <span className="w-12 shrink-0" aria-hidden="true" />
                  )}
                </div>
              ))}
              {/* 基准轴 — 四条共用一个相对成本标尺（目录价归一化）；带端刻度的轴线是
                  制图语法的尺寸标注，标尺唯一、数字不落在图上（价格下单前可预览） */}
              <div className="mt-1 flex items-center gap-3" aria-hidden="true">
                <span className="w-20 shrink-0" />
                <span className="flex min-w-0 flex-1 items-center">
                  <span className="h-2 w-px bg-enterprise-border-strong" />
                  <span className="h-px min-w-0 flex-1 bg-enterprise-border" />
                  <span className="h-2 w-px bg-enterprise-border-strong" />
                </span>
                <span className="w-12 shrink-0" />
              </div>
            </div>
          </div>
        </div>
        {/* 大瓦片 B — features.03「训练完就是新版本」：v1 → v2 差异（数字与 hero 演示同源） */}
        <div className={cardCls + ' flex flex-col p-6 sm:p-8'}>
          <h3 className="font-serif font-medium text-2xl leading-tight tracking-tight text-enterprise-text">{t('landing.features.03.title')}</h3>
          <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t('landing.features.03.desc')}</p>
          <div className="mt-6 flex flex-1 flex-col justify-center gap-2 rounded-control border border-enterprise-border bg-enterprise-bg p-4">
            {/* 模拟数据标注 — 与 A 卡 sizing/plan 行同一 i18n 键（landing.bento.demoNote） */}
            <div className="text-right font-mono text-xs text-enterprise-subtle">{t('landing.bento.demoNote')}</div>
            {VERSION_ROWS.map((v, i) => (
              <Fragment key={v.label}>
                {i > 0 ? (
                  <div className="group flex items-center gap-2 pl-1 text-xs text-enterprise-subtle" aria-hidden="true">
                    <span className="landing-chev">↓</span>
                    <span>{t('landing.bento.versionArrow')}</span>
                  </div>
                ) : null}
                <div className={`rounded-control border p-3 ${v.current ? 'border-enterprise-indigo bg-enterprise-indigo/10' : 'border-enterprise-border'}`}>
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className={v.current ? 'font-semibold text-enterprise-text' : 'text-enterprise-muted'}>{v.label}</span>
                    <span className={v.current ? 'text-enterprise-text' : 'text-enterprise-subtle'}>{t('landing.bento.trainLine1')} {v.loss}</span>
                  </div>
                  {v.current ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="border border-enterprise-indigo px-2 py-0.5 font-mono text-xs text-enterprise-indigo">{t('landing.bento.v2Badge')}</span>
                      <span className="text-xs text-enterprise-muted">{t('landing.bento.v2Note')}</span>
                    </div>
                  ) : null}
                </div>
              </Fragment>
            ))}
          </div>
        </div>
      </RevealGrid>
      {/* 小瓦片四格 — 通铺发丝格，hover 亮格。FEATURES 按内容键取文案与切片证物
          （features.01/04/05/06，TILE_STRIPS 也按内容键查表），瓦片自身不编号 */}
      <RevealGrid className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {FEATURES.map((f) => {
        const Icon = f.icon
        const Strip = TILE_STRIPS[f.key]
        return (
          <div key={f.key} className={cardCls + ' group flex flex-col p-6'}>
            <div className="flex items-center justify-between">
              {Icon ? (
                <span className={tileIcon}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              ) : <span aria-hidden="true" />}
            </div>
            <h3 className="mt-4 font-serif text-lg leading-tight tracking-tight text-enterprise-text">{f.title}</h3>
            <p className="mb-5 mt-2 text-sm leading-6 text-enterprise-muted">{f.desc}</p>
            {/* 数据切片 — 该格主张的微缩证物（见 TILE_STRIPS）。带底走 bg（比卡面
                surface 低一档），靠色阶差而不是剖面线填料划出数据区 */}
            <div aria-hidden="true" className="-mx-6 -mb-6 mt-auto flex h-14 items-center border-t border-enterprise-border bg-enterprise-bg px-5">
              {Strip ? <Strip /> : null}
            </div>
          </div>
        )
      })}
      </RevealGrid>
    </section>
  )
}

// 对比：三条横带（每条 = 一个场景 + 三种买法各自怎么落）
//
// 2026-10-16 由 3×4 表格改为三条横带。诊断（实测 390px 视口）：表格 `min-w-[760px]`
// 在 356px 可视宽里溢出 404px，**溢出的正是 Togence 那一列** —— 移动端读者看到的只有
// 「公共 MaaS」列，全部结论要横滑才拿得到，而横滑提示本身就是向读者要苦力活。
// 更根本的是容器错配：这一段的任务是「让用户点头」（认领），表格却是核验装置。
// 横带把阅读序改成 **先认领、再看答案**：
//   · 场景做成每条的头（原来只是 150px 窄列里的一行小字，视线落不到），
//   · 三种买法竖排在下面，不需要横滑、不再 min-w、
//   · 判决（✓/✕）从「读者知道问题之前就宣布结论」退回到场景之后 —— 顺序对了。
// 「推荐」角标一并删除：它是判决前置的产物，Togence 行改用 indigo 底纹自己认领。
export function CompareSection() {
  const { t } = useTranslation()
  return (
    <section id="compare" aria-labelledby="compare-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        {/* 无副标题（2026-10-16）：原句「少花钱、少干活、少扯皮」是三个形容词，
            不含任何一个读者能认出自己的具体场景——整行按构造就是会被划过去的那种。
            认领的工作交给下方每条横带的头部（§1 规则 10 删副标题的先例：features 段与
            交付段同样无副标题，因为下面的内容自己扛得住）。 */}
        <SectionHeader
          eyebrow={String(t('landing.compare.eyebrow'))}
          index={sectionIndex('compare')}
          title={String(t('landing.compare.title'))}
          titleId="compare-title"
        />
      </div>
      {/* max-w-4xl：横带每行只有一句话，拉满 1440px 会在正文右侧留出一大片空洞，
            也让行长接近 900px。收到 896px 居中，三条带子自成一块。 */}
      <div className="mx-auto mt-16 flex max-w-4xl flex-col gap-4 px-4 sm:px-6">
        {COMPARE_ROWS.map((row) => (
          <div key={row.labelKey} className={cardCls + ' overflow-hidden'}>
            {/* 场景 = 这条带子的头。读者先认出自己，再往下看三种买法各自的答案。 */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-enterprise-border bg-enterprise-surface-raised px-5 py-4 sm:px-6">
              <p className="text-base font-medium leading-6 text-enterprise-text sm:text-lg">
                {t(`landing.compare.${row.labelKey}`)}
              </p>
              {row.bandTag ? (
                <span className="border border-enterprise-border px-2 py-0.5 font-mono text-[10px] leading-4 text-enterprise-subtle">
                  {t(`landing.compare.${row.bandTag}`)}
                </span>
              ) : null}
            </div>
            <div>
              {row.cells.map((cell, i) => {
                const isOurs = i === 2
                return (
                  <div
                    key={cell.key}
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
                      {t(`landing.compare.${COMPARE_COLS[i]}`)}
                    </span>
                    <span className={`col-start-2 text-sm leading-6 sm:col-start-3 ${isOurs ? 'text-enterprise-text' : 'text-enterprise-muted'}`}>
                      {t(`landing.compare.${cell.key}`)}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

// 内部团队（backend ICP B）— 2026-10-16 新增（05 位）
//
// **这一段回答的是「我为什么要来」，不是「账单长什么样」。** 第一版写成三张计费卫生卡
// （只给总额 / 余额上限 / 可复核），被否：那是我方视角的计费说明，不是买方的转换理由。
// 买方问题只有一个——「我已经在调一个 API 了，为什么要换成你？」
//
// 后端 docs/product.md §3.B / §5 给出三条购买理由，这一段按它们的顺序写：
//   ① 对冲（§3.B「Why B became painful in 2026」）：**LLM 行是供应商可重新定价的账户**，
//      B 转不进自己的合同。原文「A duration-priced reserved endpoint is the hedge ——
//      the same fixed number, chosen for a year, is exactly what the API stopped being」。
//      注意它同时是**价格结构**主张，不是价格水平主张（同节明文禁止当价格水平卖）。
//   ② 求证（§5「Eval is a product, not a feature」）：本段的 dominant anxiety 是
//      「did my fine-tune actually help?」，eval 是唯一回答它的东西。
//   ③ 语料（§3.B「Owns private domain data 1k–100k rows」）：私有语料是 B 的入场券，
//      「不用来训练公共模型」只在 faq.a2 出现过一次。
//
// ⚠ `pricing.certaintyNote`（下单即锁价）在本段之前**全页只出现 1 次**，且埋在一屏价目
// 的 footnote 里——B 的头号理由此前没有任何读者会当理由看到。本段把它提为正文第一卡。
// 三条 bullet 全部复用已可核事实（锁价 / 预付余额语义 / 评测按次 / 组织隔离），
// 未新增任何未验证主张；每卡挂 mono 出处（§1 规则 2）。
const INTERNAL_CARDS: ReadonlyArray<{ icon: LucideIcon; key: string }> = [
  { icon: ShieldCheck, key: 'c1' },
  { icon: ScanSearch, key: 'c2' },
  { icon: Database, key: 'c3' },
]

export function InternalSection() {
  const { t } = useTranslation()
  return (
    <section id="internal" aria-labelledby="internal-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        {/* 无副标题（§1 规则 10 先例：features / delivery / compare 同）——标题已把差异说完 */}
        <SectionHeader
          eyebrow={String(t('landing.internal.eyebrow'))}
          index={sectionIndex('internal')}
          title={String(t('landing.internal.title'))}
          titleId="internal-title"
        />
      </div>
      <RevealGrid className="mt-16 grid gap-6 px-4 sm:px-6 lg:grid-cols-3">
        {INTERNAL_CARDS.map((c) => {
          const Icon = c.icon
          return (
            <div key={c.key} className={cardCls + ' flex flex-col p-6'}>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-medium leading-7 text-enterprise-text">{t(`landing.internal.${c.key}Title`)}</h3>
              <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t(`landing.internal.${c.key}Desc`)}</p>
              <p className="mt-4 border-t border-enterprise-border pt-3 font-mono text-xs leading-5 text-enterprise-subtle">
                {t(`landing.internal.${c.key}Foot`)}
              </p>
            </div>
          )
        })}
      </RevealGrid>
    </section>
  )
}

// 企业 / 私有化（交付团队）：要点 + 微信直连（含占位二维码）
//
// 2026-10-16 两次改动，同日定案。① 从 01 位撤下（首屏 hero 卖的是自助产品，第二屏接
// 「按项目接单」自相矛盾，产品本体要等到第 5 屏才出现）。② 撤到 pricing 段内做子块后
// 仍不对 —— 项目制交付是另一种**付费形态**，读者需要它是一段而不是价格尾巴，且它自带
// 二段式版面（要点卡 + 咨询卡）与微信入口，塞进 pricing 会让那一段变成三件事。
// 定案：独立成段，位置在价格之后、FAQ 之前（06 位）——先自助价与倍数，再长单形态，
// 再消化顾虑。标题同步重写（eyebrow 命名场景、标题命名差异，见 §1 主张分配表）。
export function DeliverySection({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  const [wechatCopied, setWechatCopied] = useState(false)
  const wechatId = String(t('landing.contact.wechatId'))
  const handleWechatCopy = async () => {
    try {
      await navigator.clipboard.writeText(wechatId)
      setWechatCopied(true)
      window.setTimeout(() => setWechatCopied(false), 2000)
    } catch {
      setWechatCopied(false)
    }
  }
  return (
    <section id="delivery" aria-labelledby="delivery-title" className={sectionShellPapered}>
      <div className="px-4 sm:px-6">
        {/* 无副标题：subtitle 原是 b1/b2/b3 的压缩复述（§1 规则 1）。标题已把差异说完，
            eyebrow 已把场景说完，两端都不需要预告。 */}
        <SectionHeader
          eyebrow={String(t('landing.delivery.eyebrow'))}
          index={sectionIndex('delivery')}
          title={String(t('landing.delivery.title'))}
          align="left"
          titleId="delivery-title"
        />
      </div>
      <div className="mt-10 grid gap-6 px-4 sm:px-6 lg:grid-cols-2">
        <div className={cardCls + ' p-6 sm:p-8'}>
          <ul className="flex flex-col gap-5">
            {DELIVERY_BULLETS.map((b) => {
              const Icon = b.icon
              return (
                <li key={b.key} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 text-sm leading-6 text-enterprise-text sm:text-base sm:leading-7">{t(`landing.delivery.${b.key}`)}</span>
                </li>
              )
            })}
          </ul>
          {/* 实证位 — §1 规则 2：主张挂怀疑者能自己验证的东西。b1 的白标清单 = 控制台项目页
              的「导出对账单」与交付清单导出，点一次即可验；它不复述 bullet，只指出处。 */}
          <p className="mt-6 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.delivery.evidenceNote')}</p>
          {/* 合规徽章行 — comp1（私有化许可）/ comp3（对公发票）均为既有事实；不作认证宣称。
              b3 已不再复述发票，那条主张的落点只有徽章与 faq.a5（§1 规则 3）。 */}
          <div className="mt-8 flex flex-wrap gap-2 border-t border-enterprise-border pt-6">
            {(['comp1', 'comp3'] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5 border border-enterprise-border bg-enterprise-bg px-3 py-1 font-mono text-xs text-enterprise-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-enterprise-indigo" aria-hidden="true" />
                {t(`landing.delivery.${k}`)}
              </span>
            ))}
          </div>
        </div>
        <div className={cardCls + ' flex flex-col p-6 sm:p-8'}>
          <h3 className="font-serif font-medium text-2xl leading-tight tracking-tight text-enterprise-text">{t('landing.delivery.cardTitle')}</h3>
          <p className="mt-2 text-sm leading-6 text-enterprise-muted sm:text-base sm:leading-7">{t('landing.delivery.cardDesc')}</p>
          {/* 手机上 112px 二维码只给文案列留 ~130px，按钮会被压成竖排字 —— <sm 纵向堆叠，sm+ 横排同旧版 */}
          <div className="mt-6 flex flex-1 flex-col items-start gap-4 rounded-control border border-enterprise-border bg-enterprise-bg p-4 sm:flex-row sm:items-center sm:gap-5">
            {/* 二维码占位（PLACEHOLDER）：真实 QR 素材到位后替换为 <img> */}
            <div className="flex h-28 w-28 shrink-0 flex-col items-center justify-center gap-1 border border-dashed border-enterprise-border text-enterprise-subtle" aria-label={String(t('landing.delivery.qrCaption'))} role="img">
              <QrCode className="h-10 w-10" aria-hidden="true" />
              <span className="text-xs font-medium">QR</span>
            </div>
            <div className="min-w-0">
              <p className="text-xs text-enterprise-subtle">{t('landing.contact.wechatLabel')} · {t('landing.delivery.qrCaption')}</p>
              <p className="mt-1 select-all font-mono text-lg font-semibold tracking-wide text-enterprise-text">{wechatId}</p>
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleWechatCopy}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill border border-enterprise-border bg-enterprise-surface px-3 py-1.5 text-xs font-medium text-enterprise-text hover:border-enterprise-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {wechatCopied ? t('landing.contact.copied') : t('landing.contact.copy')}
                </button>
                {/* 该卡主操作 — 实心 pill（对齐 header 注册按钮的层级） */}
                <button
                  type="button"
                  onClick={() => onOpenContact()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-enterprise-indigo px-4 text-xs font-medium text-white hover:bg-enterprise-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo focus-visible:ring-offset-2 focus-visible:ring-offset-enterprise-bg"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('landing.delivery.cta')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
