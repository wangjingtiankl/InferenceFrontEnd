// ─── 占位素材（PLACEHOLDER）────────────────────────────────────────────────
// 以下均为版面占位，不是真实统计或已获授权内容。运营替换点：
//   · USE_CASES      → 用例合集：新增/删改用例前，先核对该能力对应产品既有流程
//     （上传/数据集/SFT/评测/部署/版本），做得到才写；能力属他段（权重可带走/按
//     token 计费）只作脚注回声，不展开——主张 ≤2 次规则见 docs/landing-copy.md
//   · 等保徽章        → 资质文件核对后改 landing.delivery.comp2 文案
//   · 二维码          → 真实 QR <img> 替换 <QrCode> 占位图标
//   · MODEL_PRICE_ROWS → 卡1 价目表（必须替换）：输入/输出分价与上下文窗口就位后替换「待定」格
//     —— openapi 现只有混合价 perMillionTokensCents，输入/输出拆分是后端后续字段

// 用例位（具体 use-case 合集，2026-10-04）——判据「买家只为结果买单」，且场景必须
// 具体到行业+任务：谁、拿什么数据、训什么、接到哪。每条 = mono 行业标签 + serif 任务
// 名 + 一句配方 + mono 脚注「拿到手 · 产物」。全部对应产品既有流程（上传/数据集/
// LoRA SFT/评测/部署/版本切换/权重导出），无一虚构能力；他段主张（权重可带走/
// 报告即验收）只作脚注回声。客户带/引述/指标管道整体退场（历史版式 ba4fede / 5185082）。
export const USE_CASES: ReadonlyArray<{ tagKey: string; titleKey: string; descKey: string; footKey: string }> = [
  { tagKey: 'uc1Tag', titleKey: 'uc1Title', descKey: 'uc1Desc', footKey: 'uc1Foot' },
  { tagKey: 'uc2Tag', titleKey: 'uc2Title', descKey: 'uc2Desc', footKey: 'uc2Foot' },
  { tagKey: 'uc3Tag', titleKey: 'uc3Title', descKey: 'uc3Desc', footKey: 'uc3Foot' },
  { tagKey: 'uc4Tag', titleKey: 'uc4Title', descKey: 'uc4Desc', footKey: 'uc4Foot' },
  { tagKey: 'uc5Tag', titleKey: 'uc5Title', descKey: 'uc5Desc', footKey: 'uc5Foot' },
  { tagKey: 'uc6Tag', titleKey: 'uc6Title', descKey: 'uc6Desc', footKey: 'uc6Foot' },
]

// 卡1「调用目录模型」价目表 — 模型名与输入/输出/上下文三列全部为占位（PLACEHOLDER，必须替换），
// 价格/上下文格现渲染 landing.pricing.priceTbd，待后端目录给出分价与窗口字段后回填真实值。
export const MODEL_PRICE_ROWS = ['Llama 4', 'Qwen 3.8', 'GPT-OSS'] as const
// 大标题字体栈 — Geist（latin 展示体）后显式接 CJK：zh 字形不再落到无配对的
// system-ui（中英混排字重跳变），与 index.css :lang(zh) 的标题配对同族。
export const HEAD_FONT =
  'Geist, "Public Sans", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'

// Bento 大瓦片 A「永远选对配置」— 卡型与相对成本条。条宽 ∝ /gpu/catalog
// pricePerSecondCny（0.0061/0.0034/0.0021/0.0012 CNY/s 归一化），不显示绝对价格：
// 实际价格下单前可预览，避免落地页与目录价漂移。
export const GPU_TIERS = [
  { id: 'A100-80G', bar: 100, valuePick: false },
  { id: 'A100-40G', bar: 56, valuePick: false },
  { id: 'L20-48G', bar: 34, valuePick: false },
  { id: '4090-24G', bar: 20, valuePick: true },
] as const

// Bento 大瓦片 B「训练完就是新版本」— 版本差异数字与 hero 演示同源
// （landing.hero.demo.trainLine2 的 0.82 → 0.31），不另造指标。
export const VERSION_ROWS = [
  { label: 'v1.0', loss: '0.82', current: false },
  { label: 'v2.0', loss: '0.31', current: true },
] as const
