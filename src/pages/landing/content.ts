// ─── 用例目录（块 02 的证明位）───────────────────────────────────────────────
// 六条同构卡改为左目录/右详情自动轮替（UseCaseDirectory.tsx）。数组序即目录序：
// 交付那条打头（渠道序 C/C′ → B → A2，docs/landing-copy.md §4）。
// 运营替换点：新增/删改用例前先核对产品既有流程（导入/数据集/SFT/评测/部署/
// 版本），做得到才写；能力属他段（权重可带走/报告即验收）只作脚注回声，不展开
// —— 主张 ≤2 次规则见 docs/landing-copy.md。每条另配「示例输入 → 示例输出」
// （uc*In/uc*Out），只演示行为口径，不带任何指标数字。
// 卡号与图号水印早已收敛掉，所以这里换位不需要动两份 locale 的 key 编号。
export const USE_CASES: ReadonlyArray<{ tagKey: string; titleKey: string; descKey: string; footKey: string; inKey: string; outKey: string }> = [
  { tagKey: 'uc5Tag', titleKey: 'uc5Title', descKey: 'uc5Desc', footKey: 'uc5Foot', inKey: 'uc5In', outKey: 'uc5Out' },
  { tagKey: 'uc1Tag', titleKey: 'uc1Title', descKey: 'uc1Desc', footKey: 'uc1Foot', inKey: 'uc1In', outKey: 'uc1Out' },
  { tagKey: 'uc2Tag', titleKey: 'uc2Title', descKey: 'uc2Desc', footKey: 'uc2Foot', inKey: 'uc2In', outKey: 'uc2Out' },
  { tagKey: 'uc3Tag', titleKey: 'uc3Title', descKey: 'uc3Desc', footKey: 'uc3Foot', inKey: 'uc3In', outKey: 'uc3Out' },
  { tagKey: 'uc4Tag', titleKey: 'uc4Title', descKey: 'uc4Desc', footKey: 'uc4Foot', inKey: 'uc4In', outKey: 'uc4Out' },
  { tagKey: 'uc6Tag', titleKey: 'uc6Title', descKey: 'uc6Desc', footKey: 'uc6Foot', inKey: 'uc6In', outKey: 'uc6Out' },
]

// 大标题字体栈 — 引用 index.css 的 --font-head（Geist + 显式 CJK 回退），不复制栈本身：
// Tailwind 的 font-head 工具类（tailwind.config.js fontFamily.head）指的是同一个 token，
// 字体栈因此只有一处真源，调用点不可能各漂各的。
// 保持字符串常量是因为落地页钩子把它直接写进行内 style，font-family 的 var() 在行内
// 样式同样成立，计算值与写成字面量完全一致。
export const HEAD_FONT = 'var(--font-head)'

// ─── 图号（01–04）真源 ────────────────────────────────────────────────────────
// 落地页图号只在这里排一次：`Landing.tsx` 的 railSections 与各 section 的
// <SectionHeader index> 都从这张表取，图号 = 数组下标 +1。改节序 = 改这里的数组序，
// 两处渲染不可能各报各的号（此前是两处手写，靠注释要求「两处同改」，漏一处即右缘
// 导航轨与章节头对不上，且不报错）。
// 每个 id 与 section 的 DOM id 锚点同名 —— 锚点不随节序变，导航/页脚链接因此不用动。
// 四块各承担读者的一个决定（docs/landing-rewrite-brief.md §2.2）：主权 → 机制 →
// 对照 → 价格。
// 首屏 hero 与收尾块都不进数组，因此二者都没有图号：前者是承诺，后者是签名，都不是
// 读者的第 N 个决定。编号水印存在的判据是「决定序列就是那个数」（DESIGN.md §6 /
// PRODUCT.md Anti-references），给一个不是决定的东西编号会让那条论证开始说谎。
// 2026-10-18：原第五块 `paths`（自己开通 / 按项目开通两条对等买法）退场。它承诺的四条里
// 三条控制台里自助就有（/projects、/evals、/orders），第四条「含维护」的唯一依据是维护
// 附件 —— 一份不在任何仓里的合同文档（后端 licence-format.md 自述），无法取证。
export const LANDING_SECTIONS = ['sovereignty', 'mechanism', 'compare', 'pricing'] as const

export type LandingSectionId = (typeof LANDING_SECTIONS)[number]

/** 图号字符串（'01'…'04'）—— 未知 id 返回 null，调用方据此不渲染图号而不是印 undefined。 */
export function sectionIndex(id: LandingSectionId): string {
  return String(LANDING_SECTIONS.indexOf(id) + 1).padStart(2, '0')
}
