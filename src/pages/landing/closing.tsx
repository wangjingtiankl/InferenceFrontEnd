// 收尾块 — 首屏那句话在页面另一端再响一次，然后收在两个动作上。
//
// 它**不是**第五个编号块，也因此不进 LANDING_SECTIONS：右缘轨、页脚锚点与图号都
// 只认那块数组（content.ts），收尾块不占图号、不进轨。理由是编号水印存在的判据是
// 「决定序列就是那个数」（DESIGN.md §6 / PRODUCT.md Anti-references）—— 01–04 是
// 读者的四个决定（带得走吗 → 跑得通吗 → 凭什么信 → 多少钱），收尾不是决定，是签名。
// 首屏 hero 早就是这个形状：不在数组里，因此没有图号（content.ts 的 LANDING_SECTIONS
// 注释原话），收尾块与它同构。
//
// 三行「不…」是复述，不是新主张 —— 证据都在 01–04 里（§1 规则 2 在复述位免举证，
// 规则 3 限制同一主张的次数，这三句各自对应一个不同的、已证过的主张）：
//   「不写胶水代码」 = 02 的导入→检测选型→部署调用，JTBD 原词在 PRODUCT.md「Product Purpose」
//   「不猜卡多大」   = 02 第二步「认出要多大的卡」
//   「不自己盯账单」 = 03 的 compare.self「盯账单…全自管」
// ⚠ 收尾块**不许**出现「停着的卡不花钱」及任何同族说法：「缩容到零 ¥0」口号系 2026-10-03
// 整体退役（landing-copy.md §2），包期价里闲置那天照付（04 的 tableNote）。「盯账单」说的是
// 盯着看花在哪，与闲置计费无关，两者别混。
//
// 两条美学约束来自仓内既有规则，不是偏好：
//   · 不用 h1 —— landing-serif-coverage.test.ts 钉死落地页 h1 有且仅有 1 个（首屏），
//     且 index.css 的 zh 衬线例外只放开 `.landing-shell h1`（Noto Serif SC 子集仅 331 字，
//     放开更多标题会逐字混排）。这里用 h2，zh 下走 sans 回落。
//   · 不挂 eyebrow 胶囊 —— DESIGN.md §6：「an eyebrow on every section is AI grammar」。
//     它不是章节，章节头的两件家具（图号 + 徽标）都不该在这里出现。
//
// 字号与字重取的是**章节头那一档**（text-3xl / sm:text-5xl）+ bold，而不是比章节头小一档：
//   · 它是全页最后被读到的东西，字号小一档（实测 24px vs 章节头 48px）读起来像脚注，
//     纸面留白压着一行小字，收尾就没有收住 —— 末屏该有的重量末屏自己拿。
//   · 「签名，不是又一章」这句话由**家具缺席**兑现，不靠字号：没有图号、没有徽标、
//     左对齐窄栏、三行一句话、后面直接两个动作。字重反过来比章节头更重（bold vs
//     semibold）—— 签名的排法是短促 emphatic，不是舒展。
//   · 断行规则与 SectionHeader 的 h2 逐条对齐（text-balance 不给：这里要三行各自成句）。
//
// 对齐 —— 不是偏好，是排版事实： —— 两条都不是偏好，是排版事实：
//   · **左对齐**，不居中。居中会把三行长短不一的整句变成一个**楔形**：左右两侧同时参差，
//     读起来是诗，不是收尾（实测截图对比过）。左对齐只让右缘参差，左缘是一堵齐平的墙，
//     那才是「三句话立在那儿」的形状。顺带把最强的一句放在首行左端当锚 —— 居中会把最宽的
//     「不猜卡多大。」顶到视觉中线，反而把首句挤到次位。
//   · 两个动作跟着同一根左缘。块内没有别的东西可挂，居中按钮会浮在半空。
//   · 首屏 h1 与收尾三行共用 `max-w-[720px] + px-4 sm:px-6`，因此两端在同一条竖线上：
//     全页只有这两处是左对齐大字，页面一头一尾同一个声音。这是顺带的加成，不是理由 ——
//     真理由是上面那条参差边缘。
//
// 底纸铺 .landing-paper（全页唯一环境纹理，late.css），靠 sectionShell 的上下渐隐自然
// 收干净，不顶进页脚；进场走既有 useHeadReveal，与四块同一套 IO 机制，reduced-motion
// 由全局兜底。
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { useHeadReveal } from './chrome'
import { sectionShellPapered, primaryBtn, closedCtaBtn, secondaryBtn, usePrimaryCta } from './shared'

export function ClosingSection({ onOpenContact }: { onOpenContact: () => void }) {
  const { t } = useTranslation()
  const cta = usePrimaryCta()
  const { ref, inView } = useHeadReveal<HTMLUListElement>()
  const lines = t('landing.closing.lines', { returnObjects: true }) as unknown as string[]

  return (
    <section id="closing" aria-label={String(t('landing.closing.aria'))} className={sectionShellPapered}>
      <div className="landing-paper" aria-hidden="true" />
      <div className="px-4 sm:px-6">
        {/* 左轴与首屏 h1 同一条（hero.tsx 的 max-w-[720px] 容器都是 px-4 sm:px-6 起），
          读者视线从首屏到页尾是一条竖线。
          ⚠ landing-head-reveal 只「藏」不「显」：CSS 是 `.landing-head-reveal > * {opacity:0}`，
          必须同时挂 useHeadReveal 给的 landing-head-in 才会升起来。少挂一次三行就永久不可见。 */}
        <ul ref={ref} className={`landing-head-reveal max-w-[720px] ${inView ? 'landing-head-in' : ''}`}>
          {lines.map((line) => (
            <li
              key={line}
              className="font-serif font-bold leading-snug tracking-tight text-enterprise-text text-3xl break-words [word-break:keep-all] sm:text-5xl"
            >
              {line}
            </li>
          ))}
        </ul>
        {/* 两个动作，与 Baseten / Fireworks / Together 的收尾同构：自助 + 找人。
            目的地都是页面上已有的 —— 主 CTA 是首屏同一根分叉（usePrimaryCta），联系走
            ContactModal，与顶栏、页脚「联系我们」同一个目的地同一个动词（§1 规则 3）。
            390 首屏那道「三个 CTA 把主 CTA 挤到 top = −259px」的约束只管首屏，页面末尾
            没有那个空间压力。 */}
        <div className="mt-10 flex flex-wrap items-center gap-3">
          {!cta.closed ? (
            <PublicLink to={cta.to} onClick={cta.onClick} className={primaryBtn}>
              {String(t(cta.labelKey))} <span aria-hidden="true" className="landing-chev ml-1">→</span>
            </PublicLink>
          ) : (
            <span aria-disabled="true" className={closedCtaBtn}>{t('landing.closedCta')}</span>
          )}
          <button type="button" onClick={() => onOpenContact()} className={secondaryBtn}>
            {t('landing.closing.cta')}
          </button>
        </div>
      </div>
    </section>
  )
}
