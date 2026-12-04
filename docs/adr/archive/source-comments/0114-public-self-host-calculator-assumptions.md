---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0114-public-self-host-calculator-assumptions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e7707ec66e15cb8c5151ee755d38ef3237b89a2fd121803ecdafa19d9b96cbbd
---

# Frontend ADR-0114: Public self-host calculator assumptions

## Context

The public calculator compares a platform-published workload price with the reader's own monthly self-host spend.

## Decision

Accept one reader-supplied monthly cost, keep six auditable cost lines with derived idle cost excluded from cash totals, use fixed monthly comparison regardless of selected tier, and emit a ratio only when self-host cash meets or exceeds the published monthly price.

## Consequences

The calculator performs no capacity inference or machine lookup, missing and invalid inputs show no total rather than zero or NaN, and every displayed multiple can be recomputed from disclosed assumptions.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/tcoCalculator.test.ts:1`, `src/lib/tcoCalculator.test.ts:2`, `src/lib/tcoCalculator.test.ts:4`, `src/lib/tcoCalculator.test.ts:5`, `src/lib/tcoCalculator.test.ts:6`, `src/lib/tcoCalculator.test.ts:7`, `src/lib/tcoCalculator.test.ts:9`, `src/lib/tcoCalculator.test.ts:10`, `src/lib/tcoCalculator.test.ts:11`, `src/lib/tcoCalculator.test.ts:23`, `src/lib/tcoCalculator.test.ts:48`, `src/lib/tcoCalculator.test.ts:62`, `src/lib/tcoCalculator.test.ts:76`, `src/lib/tcoCalculator.test.ts:100`, `src/lib/tcoCalculator.test.ts:160`, `src/lib/tcoCalculator.test.ts:161`, `src/lib/tcoCalculator.test.ts:162`, `src/lib/tcoCalculator.test.ts:164`, `src/lib/tcoCalculator.test.ts:165`, `src/lib/tcoCalculator.test.ts:192`, `src/lib/tcoCalculator.test.ts:193`, `src/lib/tcoCalculator.test.ts:194`, `src/lib/tcoCalculator.test.ts:195`, `src/lib/tcoCalculator.test.ts:196`, `src/lib/tcoCalculator.test.ts:221`, `src/lib/tcoCalculator.test.ts:222`

```text
// 算账公开面的计算层守卫（docs/landing-calculator.md §2/§3，2026-10-21 公开面切流后；
// 2026-10-24 自建侧机器形态退役后重写）。
// 公开面只发布「声明的负载 → 发布价」：价格来自平台自己生成的费率卡
// （`@/lib/publicRateCard`），自建侧是**读者自己那套每月要花多少钱**（一个数）。
// 倍数句的有条件性、六个成本明细都在这里钉死 —— 任何一口径改动都会在这里变红，
// 而不是等到某天有人截图说页面上印了一句 0.9 倍。
// ⚠ 自建侧**不再有机器形态**（2026-10-24 裁定）：没有卡型、没有卡数、没有每卡月租、
// 没有挂牌点值。读者填自己的数，我们不替他取数 —— 于是公开面不出现任何机器词汇，
// 破线判定也只绑读者填的那个数。
/**
 * 示例账的负载 —— 落地页钩子与 /calculator 用的是同一个（13B · 8K · 8 并发）。
 *
 * 选这一档是因为它在发布价目表里**有价**：平台背得动这一档负载（ADR-0074），盒子里
 * 与计算器里才有平台这一侧的钱可对照。
 */
// 闲置浪费是设备月成本的拆解，不重复计入
// 运维占比随设备成本单调下降：它摊在越来越大的那笔钱上
// 运维三项与填不填无关 —— 它们是读者自己那侧固定的人力投入
// 已经在公共 API 上 → 迁移最轻
// 守卫（docs/landing-calculator.md §2.1/§3）：倍数句只在自建现金 ≥ 同一负载的包月发布价
// 时发出。这张表把「哪些格子有那句、那句话是几倍」钉死 —— 发布价或任何一条自建口径改动
// 都会在这里变红，而不是等到某天有人截图说页面上印了一句 0.9 倍。
// 复核表：每个数都是读者自己填的月成本（不是我们的档位 —— 档位 2026-10-24 起不进公开面）。
// 分母是示例负载（13B · 8K · 8）的包月发布价 4,867.21。
// 平台这一侧的包月发布价（最高一档 9,734.41）低于读者自建现金里固定的人力
// （6,250 + 2,400 + 1,800 = 10,450），所以读者的自建现金永远高过我们的价 ——
// 倍数句恒在，"自建现金低于发布价就撤下"那条分支今天没有可复算的格子。
// 规则本身不变（读者的设备成本一变就可能破线），这里把今天的事实钉住：
// 设备成本填到 0 时那句仍在，六项明细与两个合计也仍在屏上。
// 这是规则的真实形状，不是 bug：自建现金里固定的运维 ¥10,450 已经高于这个负载的
// 包月发布价，所以发句判定在这个格子上与设备成本无关。守卫把它钉住，免得日后当成 bug 去「修」。
```

### `src/lib/tcoCalculator.ts:1`, `src/lib/tcoCalculator.ts:3`, `src/lib/tcoCalculator.ts:4`, `src/lib/tcoCalculator.ts:5`, `src/lib/tcoCalculator.ts:6`, `src/lib/tcoCalculator.ts:8`, `src/lib/tcoCalculator.ts:9`, `src/lib/tcoCalculator.ts:10`, `src/lib/tcoCalculator.ts:11`, `src/lib/tcoCalculator.ts:13`, `src/lib/tcoCalculator.ts:14`, `src/lib/tcoCalculator.ts:15`, `src/lib/tcoCalculator.ts:16`, `src/lib/tcoCalculator.ts:17`, `src/lib/tcoCalculator.ts:18`, `src/lib/tcoCalculator.ts:20`, `src/lib/tcoCalculator.ts:21`, `src/lib/tcoCalculator.ts:22`, `src/lib/tcoCalculator.ts:35`, `src/lib/tcoCalculator.ts:38`, `src/lib/tcoCalculator.ts:43`, `src/lib/tcoCalculator.ts:45`, `src/lib/tcoCalculator.ts:48`, `src/lib/tcoCalculator.ts:50`, `src/lib/tcoCalculator.ts:52`, `src/lib/tcoCalculator.ts:54`, `src/lib/tcoCalculator.ts:59`, `src/lib/tcoCalculator.ts:61`, `src/lib/tcoCalculator.ts:63`, `src/lib/tcoCalculator.ts:65`, `src/lib/tcoCalculator.ts:72`, `src/lib/tcoCalculator.ts:79`, `src/lib/tcoCalculator.ts:81`, `src/lib/tcoCalculator.ts:87`, `src/lib/tcoCalculator.ts:91`, `src/lib/tcoCalculator.ts:93`, `src/lib/tcoCalculator.ts:95`, `src/lib/tcoCalculator.ts:100`, `src/lib/tcoCalculator.ts:116`, `src/lib/tcoCalculator.ts:147`, `src/lib/tcoCalculator.ts:149`, `src/lib/tcoCalculator.ts:151`, `src/lib/tcoCalculator.ts:153`, `src/lib/tcoCalculator.ts:155`, `src/lib/tcoCalculator.ts:158`, `src/lib/tcoCalculator.ts:167`, `src/lib/tcoCalculator.ts:176`, `src/lib/tcoCalculator.ts:213`

```text
// 算账的**纯计算层** —— 页面只渲染，不算数；这一层只算数，不碰网络。
// 三条纪律（复核面 = `docs/landing-calculator.md`）：
// · 假设全在 `CALC_ASSUMPTIONS`，每个值都是对客可读的行业口径，不是内部成本；
// · 六项明细每项都带口径（见 `CALC_ASSUMPTIONS` 与每行的 detail），可被读者复算；
// · 价格只走 `@/lib/publicRateCard`（平台自己生成的发布价），内部卡时费率绝不出现。
// **这一层不做容量判定**（2026-10-18 裁定，2026-10-21 公开面切流后依然成立）：
// 参数量 → 带宽、并发 → 卡数、常驻小时 → 时长档三条推导整段退役 —— 量化位宽、卸载与
// 上下文让「一个模型要几张卡」无法从参数量推出。公开面现在的口径是：**读者声明负载，
// 平台给发布价**（`@/lib/publicRateCard`），机器对读者隐身。
// **自建侧也不带机器形态**（2026-10-24 裁定）：读者只填**他自己那套每月要花多少钱**
// 一个数 —— 没有卡型、没有卡数、没有每卡月租、没有挂牌点值。于是公开面不出现任何
// 机器词汇（显存 / 卡型 / 卡数 / 卡时 / GPU），也不出现任何「我们那几档」：之前自建侧
// 那几个显存桶恰好就是平台自己的档位阶梯，印在公开页上等于把我们的能力表发了出去。
// 取数机制随之整体退场（挂牌点值、来源等级、基准月、FX、复检节奏）：读者填的是
// 他自己的数，我们不再替他取数。
// 六项明细的口径不变，只是「设备的钱」那一项的口径从「每卡月租 × 卡数」换成「你填的
// 每月设备成本」：闲置仍是它的拆解（derived，不重复计入），冷启动仍是它的按小时摊销
// （每月 720 开机小时）。
/** 一台设备跑满一个月的开机小时 —— 冷启动按小时摊销的分母。 */
/**
 * 计算的唯一假设块。每个值都是对客可读的行业口径，不是内部成本：改这里等于改对客声称。
 * 复核面 = 页面上的每条 `calculator.shDetail.*` 文案 + `docs/landing-calculator.md §2/§3`。
 */
/** 自建：设备时间的闲置占比（自建无缩容到零，设备按天付、调用按需来）。 */
/** 自建：一名运维的月全成本（含税社保），占比 0.25 FTE = 1/4 人力。 */
/** 自建：一人日按 ¥1,200（按上面月全成本 / 21 工作日取整）。 */
/** 自建：驱动/框架/运行时升级的稳定月度投入（人日）。 */
/** 自建：故障与 on-call 的月度投入（人日，含偶发突发）。 */
/** 自建：冷启动频率与单次冷启动的时长（分钟）—— 自建冷启动是自付的设备占用时间。 */
/** 计算器的输入面 —— 读者声明的负载 + 读者自己那套的每月成本 + 一个时长档。 */
/** 你现在怎么跑：只影响迁移工作量。 */
/** 读者声明的负载 —— 公开面的全部输入（模型规模 / 上下文 / 并发）。 */
/**
   * 读者自己那套每月要花多少钱（CNY）—— **一个数**，没有机器形态。
   * `null` = 还没填：自建侧此时没有合计，也没有倍数（页面上是「—」，不是 ¥0）。
   */
/** 读者自选时长档：发布价是对照分母，选中的那档另有它自己的全含价。 */
/** 这一行的金额（CNY）；`null` = 读者还没填设备月成本，这一行算不出来。 */
/** true = 已含在别的行里（如闲置浪费含在设备月成本内），不参与合计。 */
/** 现金合计（CNY）—— 六项里 derived 的行不重复计入；`null` = 设备月成本还没填。 */
/** 闲置部分（CNY）—— 设备月成本的拆解，不重复计入合计。 */
/** 运维相关合计（CNY）= 人力 + 驱动升级 + 故障响应。设备与冷启动是机器的钱，不计。 */
/** 运维相关占现金合计的百分比（0–100，四舍五入到整数）—— 「省麻烦」的可验证形式。
   *  `null` = 没有合计（设备月成本还没填），占比无从谈起。 */
/**
 * 自建全成本（读者自己那套，一个月）：六项明细 + 现金合计。
 * 闲置浪费是设备月成本的**拆解**（同一笔钱里没产出调用的部分），故不重复计入合计。
 *
 * 收显式的每月设备成本而不是查表：破线判定要绑**读者自己填的**那个数，
 * 所以成本是输入不是常量 —— 查表的事在 `monthlyComparison` 一处做。
 *
 * 边界（`docs/landing-calculator.md §3`）：这是**纯 opex 对照** —— 只计设备、人力、升级、
 * 故障与冷启动占用时间，**不含硬件购置**。摊销不进模型：计进去只会让自建更贵，省略它
 * 不会虚增我们的主张（只在多套设备区让我们更该谨慎，而那几格不发结论句）。
 */
// 运维相关只有「人的时间」那三项：设备与冷启动是机器的钱
/** 读者声明的负载 —— 对照的两边都对着它。 */
/** 读者填的每月设备成本（CNY）；`null` = 还没填。 */
/** 读者选中的那一档发布价（CNY 分）。 */
/** 同一负载的包月发布价（CNY 分）—— 自建对照的分母，窗口固定为「月」。 */
/** 该负载的四档发布价，按 `PUBLIC_TIER_ORDER` —— 读者自选时长，这张表就是比较面。 */
/**
   * 自建现金合计 ÷ 同一负载的包月发布价 —— 结论句里的那个倍数。
   * **自建现金 < 发布价时为 `null`**：结论句（`calculator.ratioNote`）是这个数的唯一消费者，
   * 破线格子不出现这句、也不代之以反向陈述。六项明细与两个合计永远在屏上，读者自己看得到谁贵。
   * 读者还没填设备月成本时也是 `null` —— 没有自建现金，就没有倍数。
   */
/**
 * 同负载月成本对照：计算器页与落地页钩子的**唯一派生面** —— 两处要显示同一个倍数，
 * 公式因此只在这里落一次（口径仍全在 `CALC_ASSUMPTIONS`）。
 * 注意窗口固定为「月」：`tier` 是读者自选的，对照分母始终是包月价，
 * 与 `ratioNote` 那句「同一个月」一致。
 */
// 非法输入（NaN / 负数 / 无穷）显式落回「还没填」，不把 NaN 漏进倍数。
/** 迁移工作量（人日区间，启发式，按现有链路）—— 三腿：接入 / 权重与数据 / 验收回归。 */
```
