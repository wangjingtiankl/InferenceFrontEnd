---
doc-type: decision-record
status: landed — 数值是候选口径（GH #189 裁定：先落可用值，后续打磨）；打磨面 = 下面两节的常数块
paths-scope: frontend
last-verified: 2026-10-10
verified-against: 551284c99e52980e9a50b78df5e01ed1594c9b8a
---

# 落地页「算账」计算器（GH #189）

GTM 计划 `Togence 90 天营销计划` §6 lever 1「定价计算器作为获客资产」的落点。
产品仓 issue：[GH #189](https://github.com/wangjingtiankl/InferenceAndTrain/issues/189)。

## 0. 形态与纪律

- **落位**：落地页新节 `#calculator`（图号 06，紧接 `#pricing`）。原文案与结构见
  `src/pages/Landing.tsx`、`src/pages/landing/calculator.tsx`。
- **公开且无 API**：四个输入全部在浏览器里算，不调任何端点、不上报。原因是控制面两个
  价格端点都挂 `requireUser`（`POST /api/sizing/quote`、`GET /api/deployments/reserved/packages`），
  未登录的获客面调不到；包价因此**静态内置**在 `src/lib/reservedPackages.ts`。
- **禁止竞品单价对比**：本节的对照只有两列 —— 「自建」与「我们」。不出现任何第三方的
  产品名或单价表；自建侧的 GPU 月租只以「主流 GPU 云同档按需月租」的区间点值出现。
- **成本只作佐证**：结论句落在「省心 / 全流程」（迁移工作量 + 全含价），不落在「最便宜」。
- **价格面**：只走时长档全含价（`src/lib/reservedPackages.ts`，即 §3a 的 Track B）。
  内部卡时费率不出现在任何地方 —— 包价 ÷ 窗口 ÷ 档位乘数可反推 source 成本，所以窗口秒数
  与档位乘数**也不在前端**，只在 `src/lib/reservedPackages.test.ts` 里做复核。

## 1. 输入 / 输出契约

| 输入 | 取值 | 用途 |
|---|---|---|
| `stack` 你现在怎么跑 | `public-api` / `cloud-gpu` / `own-server` / `none` | 只影响迁移工作量 |
| `paramsBand` 参数量 | `0-7B` / `7-13B` / `13-30B` / `30-70B` / `70B+` | 决定卡带宽 + 最低卡数 |
| `dailyTokens` 日均 token | 非负整数 | 决定时长档（以及是否值得包端点） |
| `peakConcurrency` 峰值并发 | 非负整数 | 决定卡数上调 |

| 输出 | 内容 |
|---|---|
| 容量档建议 | `band · cards · tier` + 该档全含价 + 摊薄对照（同容量逐日买包天档 × 30 天） |
| 迁移工作量 | 三腿人日区间（接入 / 权重与数据 / 验收回归） + 合计 |
| 自建（同容量，一个月） | 六项明细 + 现金合计 + 闲置占比，与我们的包月档并列 |

三个非包结论：`eval-face`（量太小 → 走 ADR-0047 限流评估面）、`sales`（超出自助卡数）。

## 2. 打磨面 A —— 档位映射规则（候选口径）

实现在 `src/lib/tcoCalculator.ts`；假设与阈值各自成块，是**唯一复核面**。

### 2.1 参数量 → 卡带宽 + 卡数

fp16 权重 ≈ 2 GB/B 参数，带宽取能装下权重 + 余量的最窄一档（与产品仓 §2.4 经验表的
量级一致：llama 7B≈14 GB、13B≈26 GB、deepseek-16B≈32 GB、70B≈140 GB）：

| 参数量 | 权重 | band | 最低卡数 |
|---|---|---|---|
| ≤ 7B | 14 GB | 24G | 1 |
| 7–13B | 26 GB | 48G | 1 |
| 13–30B | 60 GB | 80G | 1 |
| 30–70B | 140 GB | 80G | 2 |
| 70B 以上 | 180 GB | 80G | 4 |

### 2.2 并发 → 卡数上调

`cards = 能装下 max(最低卡数, ceil(峰值并发 ÷ 8)) 的最小档（1/2/4）`；> 4 卡 = `sales`
（超出自助容量 → 私有化许可 / 联系销售）。`8` 是「每卡承载并发流数」的假设值。

### 2.3 日均 token → 时长档

先把 token 量折成**端点需常驻的小时/天**：
`residentHoursPerDay = min(24, dailyTokens ÷ (500 × 3600 × cards))`（500 = 单卡保守
token/s，假设值）。再按「越接近常驻，越该买长档（单价最低、但整窗计费）」上取：

| 常驻小时/天 | 档 | 理由 |
|---|---|---|
| < 0.5 | 不出包（评估面） | 用不满一个常驻端点 |
| < 3 | 包天 | 稀疏突发 |
| < 10 | 包周 | 每天数小时 |
| < 20 | 包月 | 白班常驻 |
| ≥ 20 | 包季 | 近乎 24×7 |

**打磨方式**：500 tok/s、8 并发/卡等假设与上表阈值都收在 `CALC_ASSUMPTIONS` /
`RESIDENT_HOURS_TIER_CUTOFFS` 两个常数块里 —— 改口径只动这一处，UI 与契约不动。

## 3. 打磨面 B —— 自建六项基准（候选口径）

`estimateSelfHostCost`，按「同容量、一个月」。每一项的口径与来源都印在页面上
（`landing.calc.shDetail.*`），读者可复算。

| 项 | 口径（假设） | 来源性质 |
|---|---|---|
| GPU 月租 | 主流 GPU 云同档**按需**月租点值：24G ¥1,800 / 48G ¥4,000 / 80G ¥11,000 / 80G-H ¥22,000 每卡 | 公开挂牌区间中位（页面显示 ¥1,500–2,500 等区间） |
| 运维人力 | 0.25 FTE × ¥25,000/月（工程师月全成本） | 公开招聘行情，非本平台成本 |
| 闲置浪费 | GPU 月租 × 70%（自建无缩容到零） | **拆解项**，已含在 GPU 月租内，不重复计入合计 |
| 驱动与框架维护 | 2 人日/月 × ¥1,200 | 经验值（CUDA/驱动/vLLM 升级） |
| 故障响应 | 1.5 人日/月 × ¥1,200 | 经验值（on-call + 偶发突发） |
| 冷启动 | 20 次/天 × 5 分钟 × 30 天 × 卡时价 | 自建冷启动是自付卡时（我们侧冷启动不计费） |

**结论只作佐证**：`ratioNote` 只陈述「自建支出约是我们的 N 倍 —— 差额在运维人力与
闲置卡时」，并把脚注钉死为「用来说明自己拼链路的总成本，不是与第三方单品单价的对比」。

**打磨方式**：六个基准值与口径收在 `CALC_ASSUMPTIONS.rentCnyPerCardMonth` 等常数里，
改值即改文案（每项口径都由 `landing.calc.shDetail.*` 插值渲染）。基准是**对客可读的行业
口径**，不是内部成本（内部成本是 operator-only，见产品仓 `docs/product.md` §O1）。

## 4. 已定：worked example（验收锚点）

GH #189 done-when 要求「一个 worked example 复现 §3a 的 Track B 档位价」：

- **24G · 1 卡 · 包月 = ¥1,759.68** —— 即 §3a 算式 `source 卡时成本 × 720 h × 1.3` 的
  进位结果（source 成本是产品仓 §O1 的 operator-only 口径，不在此复述；核算所需的常数
  只存在于 `src/lib/reservedPackages.test.ts`）。落地页既有「¥81 起」即同表 24G 包天 = ¥81.22。
- 计算器自查例：7–13B / 2,000,000 token/天 / 并发 8 → **48G · 1 卡 · 包天 = ¥171.08**
  （断言在 `src/lib/tcoCalculator.test.ts`）。

## 5. 复核

```bash
pnpm typecheck && npx vitest run src/lib/reservedPackages.test.ts src/lib/tcoCalculator.test.ts
pnpm check:tokens && pnpm lint
```

包价表随产品仓定价变更而变：改 `src/lib/reservedPackages.ts` 的值，测试会用产品仓的
`reservedEndpointPriceCents` 算式（source × 窗口 × 乘数）复核是否一致。
