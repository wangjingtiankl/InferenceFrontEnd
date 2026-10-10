// 中段 sections — proof(用例目录) / how(四步链) / features(bento) / compare(三列表)
// / delivery(企业交付)。从 Landing.tsx 拆出（#37）。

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
import { GPU_TIERS, VERSION_ROWS } from './content'
import { cardCls } from './shared'

// key = 内容键（i18n 后缀 landing.features.NN，语义固定，同时是 TILE_STRIPS 的查表键）。
// 瓦片自身不再编号：版面序号只留在分节头（01–09）。
type Feature = { key: string; title: string; desc: string; icon?: LucideIcon; large?: boolean }

type CompareCellKind = 'good' | 'bad'
const COMPARE_ROWS: ReadonlyArray<{ labelKey: string; cells: ReadonlyArray<{ kind: CompareCellKind; key: string }> }> = [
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

// 交付段 bullets 图标 — 按项目计费 / 验收证据 / 发票结算 / 私有化许可。
const DELIVERY_BULLETS: ReadonlyArray<{ icon: LucideIcon; key: string }> = [
  { icon: Wallet, key: 'b1' },
  { icon: FileCheck2, key: 'b2' },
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
    <section id="proof" aria-labelledby="proof-title" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.proof.eyebrow'))}
          index="01"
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
    <section id="how" aria-labelledby="how-title" className="scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.how.eyebrow'))}
          index="02"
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
                  <span className="inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="mt-4 font-serif text-lg leading-tight tracking-tight text-enterprise-text">{t(`landing.how.${s.titleKey}`)}</h3>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t(`landing.how.${s.descKey}`)}</p>
              </div>
              {i < HOW_STEPS.length - 1 ? (
                <div aria-hidden="true" className="flex items-center justify-center px-1 text-enterprise-indigo lg:px-2">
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
      {/* 回程闭环 — 第四步（训练/评测）产出的新版本折回部署：两条竖引线自首末卡底心
          落到回程线，左端箭头收回第一步；中央压一句闭环注（训练证据留在 bento B，
          同组数字不第三次出现）。首末卡底心 ≈ 12.5% / 87.5%（卡间细箭头占宽可忽略） */}
      <div className="mt-0 hidden px-4 sm:px-6 lg:block">
        <div className="relative h-12">
          <span aria-hidden="true" className="absolute left-[12.5%] top-0 bottom-0 w-px bg-enterprise-border" />
          <span aria-hidden="true" className="absolute right-[12.5%] top-0 bottom-0 w-px bg-enterprise-border" />
          <span aria-hidden="true" className="absolute bottom-0 left-[12.5%] right-[12.5%] h-px bg-enterprise-border" />
          {/* 左引线顶端的向上箭头 — 旋转放外层、动画归内层（.landing-chev 的 display 会盖掉同层类） */}
          <span aria-hidden="true" className="absolute left-[12.5%] -top-1.5 -translate-x-1/2 rotate-[-90deg] text-enterprise-indigo">
            <span className="landing-chev text-sm leading-none">→</span>
          </span>
          <div className="absolute inset-x-0 bottom-0 flex -translate-y-1/2 justify-center">
            <div className="bg-enterprise-bg px-3">
              <span className="font-mono text-xs text-enterprise-subtle">{t('landing.how.loopNote')}</span>
            </div>
          </div>
        </div>
      </div>
      {/* 窄屏回程 — 画不下闭合线，退化为居中的闭环一句 */}
      <div className="mt-3 flex justify-center lg:hidden">
        <span className="text-center font-mono text-xs text-enterprise-subtle">{t('landing.how.loopNote')}</span>
      </div>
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
    <section id="features" aria-labelledby="features-title" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.features.eyebrow'))}
          index="03"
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
                  <div className="flex items-center gap-2 pl-1 text-xs text-enterprise-subtle" aria-hidden="true">
                    <span className="landing-chev">↓</span>
                    <span>{t('landing.bento.versionArrow')}</span>
                  </div>
                ) : null}
                <div className={`rounded-control border p-3 ${v.current ? 'border-enterprise-indigo bg-enterprise-indigo/10' : 'border-enterprise-border'}`}>
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className={v.current ? 'font-semibold text-enterprise-text' : 'text-enterprise-muted'}>{v.label}</span>
                    <span className={v.current ? 'text-enterprise-text' : 'text-enterprise-subtle'}>{t('landing.hero.demo.trainLine1')} {v.loss}</span>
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
                <span className="inline-flex h-9 w-9 items-center justify-center border border-enterprise-border bg-enterprise-bg text-enterprise-indigo">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              ) : <span aria-hidden="true" />}
            </div>
            <h3 className="mt-4 font-serif text-lg leading-tight tracking-tight text-enterprise-text">{f.title}</h3>
            <p className="mb-5 mt-2 text-sm leading-6 text-enterprise-muted">{f.desc}</p>
            {/* 数据切片 — 该格主张的微缩证物（见 TILE_STRIPS），坐在剖面线带上 */}
            <div aria-hidden="true" className="landing-redact -mx-6 -mb-6 mt-auto flex h-14 items-center border-t border-enterprise-border px-5">
              {Strip ? <Strip /> : null}
            </div>
          </div>
        )
      })}
      </RevealGrid>
    </section>
  )
}

// 对比：三列表（公共 MaaS / 自己租卡 / Togence）
export function CompareSection() {
  const { t } = useTranslation()
  return (
    <section id="compare" aria-labelledby="compare-title" className="scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.compare.eyebrow'))}
          index="04"
          title={String(t('landing.compare.title'))}
          subtitle={String(t('landing.compare.subtitle'))}
          titleId="compare-title"
        />
      </div>
      <div className="mt-16 px-4 sm:px-6">
        {/* <sm 表格 760px 定宽，Togence 列在首屏之外 —— 给一行显式横滑提示；sm+ 单屏放得下，不渲染 */}
        <p aria-hidden="true" className="mb-3 font-mono text-xs text-enterprise-subtle sm:hidden">{t('landing.compare.swipeHint')}</p>
        <div className="table-wrap">
        {/* 外框由格子自己画：左/上/下灰框，Togence 列整列 indigo 框（含上下沿封口）并独占右缘 ——
            不再叠容器 border，避免右缘双线；行 hover 提亮 */}
        <div className="min-w-[760px] overflow-hidden rounded-none bg-enterprise-surface">
          <div className="grid grid-cols-[150px_1fr_1fr_1.3fr] border-b border-enterprise-border bg-enterprise-surface-raised">
            <div className="border-l border-t border-enterprise-border px-4 py-3" aria-hidden="true" />
            <div className="border-l border-t border-enterprise-border px-4 py-3 text-sm font-medium text-enterprise-muted">{t('landing.compare.colMaaS')}</div>
            <div className="border-l border-t border-enterprise-border px-4 py-3 text-sm font-medium text-enterprise-muted">{t('landing.compare.colSelf')}</div>
            <div className="flex items-center gap-2 border-x border-t border-enterprise-indigo bg-enterprise-indigo/10 px-4 py-3 text-sm font-semibold text-enterprise-text">
              {t('landing.compare.colTogence')}
              <span className="bg-enterprise-indigo px-2 py-0.5 font-mono text-xs font-medium text-white">{t('landing.pricing.recommended')}</span>
            </div>
          </div>
          {COMPARE_ROWS.map((row, rowIdx) => (
            <div
              key={row.labelKey}
              className="grid grid-cols-[150px_1fr_1fr_1.3fr] transition-colors duration-150 hover:bg-enterprise-raised"
            >
              <div className="border-b border-l border-enterprise-border px-4 py-4 text-xs font-medium leading-5 text-enterprise-subtle">{t(`landing.compare.${row.labelKey}`)}</div>
              {row.cells.map((cell, i) => (
                <div
                  key={cell.key}
                  className={`flex items-start gap-2 px-4 py-4 text-sm leading-6 ${
                    i === 2
                      ? `border-x border-enterprise-indigo bg-enterprise-indigo/10 text-enterprise-text ${
                          rowIdx === COMPARE_ROWS.length - 1 ? 'border-b' : 'border-b border-b-enterprise-border'
                        }`
                      : 'border-b border-l border-enterprise-border text-enterprise-muted'
                  }`}
                >
                  {cell.kind === 'good' ? (
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-enterprise-success" aria-label="✓" />
                  ) : (
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-enterprise-danger" aria-label="✕" />
                  )}
                  <span className="min-w-0">{t(`landing.compare.${cell.key}`)}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
        </div>
      </div>
    </section>
  )
}

// 企业 / 私有化（交付团队）：要点 + 微信直连（含占位二维码）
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
    <section id="delivery" aria-labelledby="delivery-title" className="relative isolate scroll-mt-20 border-b border-enterprise-border py-16 sm:py-24">
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.delivery.eyebrow'))}
          index="07"
          title={String(t('landing.delivery.title'))}
          subtitle={String(t('landing.delivery.subtitle'))}
          align="left"
          titleId="delivery-title"
        />
      </div>
      <div className="mt-16 grid gap-6 px-4 sm:px-6 lg:grid-cols-2">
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
          {/* 合规徽章行 — comp1（私有化许可）/ comp3（对公发票）均为既有事实；不作认证宣称 */}
          <div className="mt-8 flex flex-wrap gap-2 border-t border-enterprise-border pt-6">
            {(['comp1', 'comp3'] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5 border border-enterprise-border bg-enterprise-bg px-3 py-1 font-mono text-xs text-enterprise-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-enterprise-indigo" aria-hidden="true" />
                {t(`landing.delivery.${k}`)}
              </span>
            ))}
          </div>
          {/* 数据边界口径脚注 — 托管与私有化的流量差异一行说清，细则指向 FAQ 第 2 条 */}
          <p className="mt-3 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.delivery.boundaryNote')}</p>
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
