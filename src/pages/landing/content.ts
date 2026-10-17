// ─── 占位素材（PLACEHOLDER）────────────────────────────────────────────────
// 以下均为版面占位，不是真实统计或已获授权内容。运营替换点：
//   · USE_CASES      → 用例合集：新增/删改用例前，先核对该能力对应产品既有流程
//     （上传/数据集/SFT/评测/部署/版本），做得到才写；能力属他段（权重可带走/报告
//     即验收）只作脚注回声，不展开——主张 ≤2 次规则见 docs/landing-copy.md；
//     每条另配「示例输入 → 示例输出」（uc*In/uc*Out），只演示行为口径，不带指标
//   · 二维码          → 真实 QR <img> 替换 <QrCode> 占位图标
// 用例位（具体 use-case 合集，2026-10-04）——判据「买家只为结果买单」，且场景必须
// 具体到行业+任务：谁、拿什么数据、训什么、接到哪。每条 = mono 行业标签 + serif 任务
// 名 + 一句配方 + mono 脚注「拿到手 · 产物」。全部对应产品既有流程（上传/数据集/
// LoRA SFT/评测/部署/版本切换/权重导出），无一虚构能力；他段主张（权重可带走/
// 报告即验收）只作脚注回声。客户带/引述/指标管道整体退场（历史版式 ba4fede / 5185082）。
export const USE_CASES: ReadonlyArray<{ tagKey: string; titleKey: string; descKey: string; footKey: string; inKey: string; outKey: string }> = [
  // 主航道第一位 = 客户专属模型交付（渠道顺序 C/C′ → B → A2，docs/landing-copy.md §4；
  // 后端 docs/product.md §3 gh #201 重判）。数组序即目录序：卡号与图号水印早已收敛掉，
  // 所以这里换位不需要动两份 locale 的 key 编号。
  { tagKey: 'uc5Tag', titleKey: 'uc5Title', descKey: 'uc5Desc', footKey: 'uc5Foot', inKey: 'uc5In', outKey: 'uc5Out' },
  { tagKey: 'uc1Tag', titleKey: 'uc1Title', descKey: 'uc1Desc', footKey: 'uc1Foot', inKey: 'uc1In', outKey: 'uc1Out' },
  { tagKey: 'uc2Tag', titleKey: 'uc2Title', descKey: 'uc2Desc', footKey: 'uc2Foot', inKey: 'uc2In', outKey: 'uc2Out' },
  { tagKey: 'uc3Tag', titleKey: 'uc3Title', descKey: 'uc3Desc', footKey: 'uc3Foot', inKey: 'uc3In', outKey: 'uc3Out' },
  { tagKey: 'uc4Tag', titleKey: 'uc4Title', descKey: 'uc4Desc', footKey: 'uc4Foot', inKey: 'uc4In', outKey: 'uc4Out' },
  { tagKey: 'uc6Tag', titleKey: 'uc6Title', descKey: 'uc6Desc', footKey: 'uc6Foot', inKey: 'uc6In', outKey: 'uc6Out' },
]

// 大标题字体栈 — 引用 index.css 的 --font-head（Geist + 显式 CJK 回退），不复制栈本身：
// Tailwind 的 font-head 工具类（tailwind.config.js fontFamily.head）指的是同一个 token，
// 字体栈因此只有一处真源，三处调用点不可能各漂各的。
// 保持字符串常量是因为三处调用点（hero 副标题 / pricing 价签 ×2）把它直接写进行内
// style，font-family 的 var() 在行内样式同样成立，计算值与写成字面量完全一致。
export const HEAD_FONT = 'var(--font-head)'

// ─── 图号（01–09）真源 ────────────────────────────────────────────────────────
// 落地页图号只在这里排一次：`Landing.tsx` 的 railSections 与各 section 的
// <SectionHeader index> 都从这张表取，图号 = 数组下标 +1。改节序 = 改这里的数组序，
// 两处渲染不可能各报各的号（此前是两处手写 01–09，靠注释要求「两处同改」，漏一处即
// 右缘导航轨与章节头对不上，且不报错）。
// 每个 id 与 section 的 DOM id 锚点同名 —— 锚点不随节序变，导航/页脚链接因此不用动。
export const LANDING_SECTIONS = [
  'compare',
  'how',
  'features',
  'proof',
  'internal',
  'pricing',
  'delivery',
  'faq',
  'cta',
] as const

export type LandingSectionId = (typeof LANDING_SECTIONS)[number]

/** 图号字符串（'01'…'09'）—— 未知 id 返回 null，调用方据此不渲染图号而不是印 undefined。 */
export function sectionIndex(id: LandingSectionId): string {
  return String(LANDING_SECTIONS.indexOf(id) + 1).padStart(2, '0')
}

// Bento 大瓦片 A「永远选对配置」— 卡型与相对成本条。条宽 ∝ /gpu/catalog
// pricePerSecondCny（0.0061/0.0034/0.0021/0.0012 CNY/s 归一化），不显示绝对价格：
// 实际价格下单前可预览，避免落地页与目录价漂移。
export const GPU_TIERS = [
  { id: 'A100-80G', bar: 100, valuePick: false },
  { id: 'A100-40G', bar: 56, valuePick: false },
  { id: 'L20-48G', bar: 34, valuePick: false },
  { id: '4090-24G', bar: 20, valuePick: true },
] as const

// Bento 大瓦片 B「训练完就是新版本」— 版本差异数字是训练损失的示意（不是实测指标）。
// hero 演示只演部署冷启动一轮，训练/评测轮已从首屏撤走，这两个数不再与任何 i18n key 同源。
export const VERSION_ROWS = [
  { label: 'v1.0', loss: '0.82', current: false },
  { label: 'v2.0', loss: '0.31', current: true },
] as const
