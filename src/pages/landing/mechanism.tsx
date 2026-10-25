// 块 02 `mechanism`（图号 02）— 贴一个链接就能开始：训练、部署、调用每一步都在
// 读者自己的控制台里。合并了旧 `how`（四步链）与 `proof`（用例目录）两块。
//
// 这一块回答读者的第三个决定：「贴个链接真能跑起来吗？微调到底有没有用？」——
// 一个动作加一个答案，所以机制与求值门同块。
//
// ⚠ 纪律（docs/landing-rewrite-brief.md §2.3 块 02）：
//   · 第一句接住「有数据没模型」那一类（04 硬要求）：副标题已经说过「贴链接」，
//     这里不能重复链接，要往下走一格到训练；
//   · 规模上限只有两句（13 家族 / ≤16B），180B 那句不上页（账本判未实证）；
//     承载它们的那张卡与右邻求值门卡同形（图标 + 标题 + 正文），标题只做解码不带数字；
//   · 有界 demo 面在公开面零字 —— 不放评估面、不写零承诺路径、不给它留占位行，
//     也不加否认句（那会把已删的销售异议请回来）。
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { GraduationCap, Layers, Rocket, ScanSearch, Upload } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { RevealGrid, SectionHeader } from './chrome'
import { UseCaseDirectory } from './UseCaseDirectory'
import { sectionIndex } from './content'
import { cardCls, sectionShell, tileIcon } from './shared'

// 三步 — 流程词汇与控制台一致（导入 → 检测选型 → 部署调用）。第四步「训练与评测」
// 折进下面的求值门，不再单列一步。
const STEPS: ReadonlyArray<{ icon: LucideIcon; titleKey: string; descKey: string }> = [
  { icon: Upload, titleKey: 'stepImport.title', descKey: 'stepImport.desc' },
  { icon: ScanSearch, titleKey: 'stepSizing.title', descKey: 'stepSizing.desc' },
  { icon: Rocket, titleKey: 'stepDeploy.title', descKey: 'stepDeploy.desc' },
]

export function MechanismSection() {
  const { t } = useTranslation()
  return (
    <section id="mechanism" aria-labelledby="mechanism-title" className={sectionShell}>
      <div className="px-4 sm:px-6">
        <SectionHeader
          eyebrow={String(t('landing.mechanism.eyebrow'))}
          index={sectionIndex('mechanism')}
          title={String(t('landing.mechanism.title'))}
          subtitle={String(t('landing.mechanism.subtitle'))}
          titleId="mechanism-title"
        />
      </div>
      {/* 链条布局 — 卡片间显式箭头表达「一条链」（标题的同一句视觉话），桌面 → 竖排 ↓。
          边框卡与相邻用例目录的发丝格区分开，打破通铺网格的连续感 */}
      <RevealGrid className="mt-16 flex flex-col gap-3 px-4 sm:px-6 lg:flex-row lg:items-stretch lg:gap-0">
        {STEPS.map((s, i) => {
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
                <h3 className="mt-4 font-serif text-lg leading-tight tracking-tight text-enterprise-text">
                  {t(`landing.mechanism.${s.titleKey}`)}
                </h3>
                <p className="mt-2 text-sm leading-6 text-enterprise-muted">{t(`landing.mechanism.${s.descKey}`)}</p>
              </div>
              {i < STEPS.length - 1 ? (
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

      {/* 规模上限两句 + 求值门 —— 都回答「能不能开始 / 有没有用」，不是疑虑。
          两句限定词（13 个家族 + other、≤16B）一个字都不能少（§7.4 钉死）。 */}
      <div className="mx-auto mt-16 grid max-w-4xl gap-3 px-4 sm:px-6 lg:grid-cols-2">
        <div className={cardCls + ' flex flex-col p-6'}>
          <div className="flex items-center gap-3">
            <span className={tileIcon}>
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="font-serif text-lg leading-tight tracking-tight text-enterprise-text">
              {t('landing.mechanism.scaleLimits.title')}
            </h3>
          </div>
          <p className="mt-4 text-sm leading-7 text-enterprise-muted">{t('landing.mechanism.scaleLimits.families')}</p>
          <p className="mt-2 text-sm leading-7 text-enterprise-muted">{t('landing.mechanism.scaleLimits.fineTuneBase')}</p>
        </div>
        <div className={cardCls + ' flex flex-col p-6'}>
          <div className="flex items-center gap-3">
            <span className={tileIcon}>
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="font-serif text-lg leading-tight tracking-tight text-enterprise-text">
              {t('landing.mechanism.evalGate.title')}
            </h3>
          </div>
          <p className="mt-4 text-sm leading-7 text-enterprise-muted">{t('landing.mechanism.evalGate.desc')}</p>
          <p className="mt-auto pt-4 font-mono text-xs leading-5 text-enterprise-subtle">{t('landing.mechanism.evalGate.foot')}</p>
        </div>
      </div>

      {/* 用例目录 — 块 02 的下半段，也是这一块现在的实证位（命令卡 2026-10-18 删除，
          理由见 docs/landing-copy.md 块 02 行）：六条都对应控制台既有流程，
          每条自带一对示例输入输出，是读者能在匿名态下读到的东西。 */}
      <div className="mt-16">
        <div className="px-4 sm:px-6">
          <SectionHeader
            eyebrow={String(t('landing.mechanism.useCase.eyebrow'))}
            title={String(t('landing.mechanism.useCase.title'))}
            subtitle={String(t('landing.mechanism.useCase.subtitle'))}
            align="left"
          />
        </div>
        <div className="px-4 sm:px-6">
          <UseCaseDirectory />
        </div>
      </div>
    </section>
  )
}
