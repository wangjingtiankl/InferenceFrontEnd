---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0113-generated-public-rate-card-and-machine-fact-boundary.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fbe4ea0c44cb61ce3f32cbfb0a591a8b746b3195c281f7534911724755990f61
---

# Frontend ADR-0113: Generated public rate card and machine-fact boundary

## Context

Landing and calculator prices must come from the platform's generated measurements without publishing internal capability or pricing facts.

## Decision

Use the generated rate card as the only price source, publish no price for unmeasured workloads, round declarations upward, derive starting prices and content-anchored edition dates from the artifact, and ban machine facts from public source, locale keys, and inline fallback copy.

## Consequences

Public surfaces cannot diverge or guess prices, readers can identify the cached price edition, and internal GPU bands or shadow SKU data cannot leak into the public bundle.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/publicRateCard.test.ts:3`, `src/lib/publicRateCard.test.ts:4`, `src/lib/publicRateCard.test.ts:5`, `src/lib/publicRateCard.test.ts:36`, `src/lib/publicRateCard.test.ts:102`, `src/lib/publicRateCard.test.ts:116`, `src/lib/publicRateCard.test.ts:147`, `src/lib/publicRateCard.test.ts:148`, `src/lib/publicRateCard.test.ts:165`, `src/lib/publicRateCard.test.ts:166`, `src/lib/publicRateCard.test.ts:193`, `src/lib/publicRateCard.test.ts:194`, `src/lib/publicRateCard.test.ts:202`, `src/lib/publicRateCard.test.ts:207`, `src/lib/publicRateCard.test.ts:217`, `src/lib/publicRateCard.test.ts:218`, `src/lib/publicRateCard.test.ts:219`, `src/lib/publicRateCard.test.ts:220`, `src/lib/publicRateCard.test.ts:221`, `src/lib/publicRateCard.test.ts:222`, `src/lib/publicRateCard.test.ts:263`, `src/lib/publicRateCard.test.ts:324`, `src/lib/publicRateCard.test.ts:325`, `src/lib/publicRateCard.test.ts:326`, `src/lib/publicRateCard.test.ts:327`

```text
// 公开面只发布「声明的负载 → 发布价」：档位、卡数、卡型、费率、乘数、窗口秒数一个都
// 不许出现在公开面的源码或产物里。这份测试就是那道守卫 —— 它可以在测试文件里写出
// 机器词汇（测试不入 bundle），但公开面自己的文件里一个字都不许有。
/**
 * 平台的能力档阶梯（24G / 48G / 80G / 96G / 80G-H）—— 运营方的卡时账本单位，
 * 公开面一律不许出现。
 *
 * 按**模式**匹配，不按字面量：旧闸门比的是带引号的 `'24G'`，于是同一个阶梯的
 * 另一种写法（`'24GB'`、`"≥24GB 显存"`）全部绕过，闸门在带着阶梯的文件上报 PASS。
 *
 * `'24GB'` 现在也在射程内：2026-10-24 自建侧的机器形态整体退役（读者只填
 * 「自己那套每月成本」一个数），那四个显存桶**不再有任何理由出现在公开面** ——
 * 它们本来就是平台自己的档位阶梯，印在公开页上等于把我们的能力表发了出去。
 */
// 3-7B 档平台没有实测（ADR-0074），所以这一档**没有发布价**：页面写「按需报价」。
// 没有实测的档位没有价格（undefined）—— 单调性只在有价的那几档之间成立。
// 有价的行给满四档；平台没有实测的档位**一档都不给**（页面写「按需报价」，
// 不猜价 —— ADR-0074）。
// 每一档都落进恰好一个区间（区间 = 阶梯的连续切分），且那一档的价等于这个区间的价 ——
// 合并只是把同一行数字抄一遍的档并进一个区间，不改任何一个规格的公开价。
// 档位阶梯按模式匹配（见 BAND_KEY_PATTERN 的注释）：字面量比较会漏掉
// '24GB' 与 "≥24GB 显存" 这两种写法，闸门就会在带着阶梯的文件上报 PASS。
// 旧闸门只比 "'24G'" 这种带引号的字面量，所以下面几种写法它一个都抓不住。
// 读者自己那张卡的显存桶也退役了 —— 它同样是那个阶梯的另一种写法。
// zh.json / en.json 是整本静态 import 进 bundle 的（src/i18n/index.ts 静态引入 zh.json +
// en.json，src/main.tsx 引入 @/i18n），所以文案里的一行字跟着落地页一起发出去。
// 卡型名的真源是后端的 pricing 表：console 没有 GPU 目录客户端（GET /gpu/catalog 已无
// console 消费者），文案里再抄一份 SKU 就是一份会烂掉的影子数据（ADR-0052 §公开面）。
// 档位键（24G / 48G / 80G / 96G / 80G-H）是运营方的卡时账本单位（ADR-0041），console 拥有它，
// 所以放行；公开面（landing.* / calculator.*）发布的是「负载 → 发布价」，形状里没有档位。
/** 读一本 locale，摊平成「JSON 路径 → 文本」清单（键名与值都收：键名也是发出去的文案）。 */
// locale 是整本进 bundle 的，源码里的内联兜底文案（t(key, { defaultValue })）同样
// 进 bundle —— 卡名一旦写进源码，落地页的产物里就带着它（ADR-0052 §公开面）。
// 卡身份的真源在后端的 pricing 表，console 没有 GPU 目录客户端，写死就是影子数据。
// 机器字段名只禁在文案里：源码注释提到 wire 字段名是合法的（错误文案样例）。
```

### `src/lib/publicRateCard.ts:1`, `src/lib/publicRateCard.ts:3`, `src/lib/publicRateCard.ts:4`, `src/lib/publicRateCard.ts:5`, `src/lib/publicRateCard.ts:6`, `src/lib/publicRateCard.ts:8`, `src/lib/publicRateCard.ts:9`, `src/lib/publicRateCard.ts:10`, `src/lib/publicRateCard.ts:11`, `src/lib/publicRateCard.ts:12`, `src/lib/publicRateCard.ts:14`, `src/lib/publicRateCard.ts:15`, `src/lib/publicRateCard.ts:43`, `src/lib/publicRateCard.ts:52`, `src/lib/publicRateCard.ts:77`, `src/lib/publicRateCard.ts:107`, `src/lib/publicRateCard.ts:136`, `src/lib/publicRateCard.ts:161`, `src/lib/publicRateCard.ts:174`

```text
// 公开面的**唯一**价格来源 —— 平台自己生成的费率卡（ADR-0052 §公开面）。
// 真源在后端：`scripts/public-rate-card.ts` 把 `reservedEndpointPriceCents` 的输出
// 写成 `src/lib/publicRateCard.generated.ts`。落地页块 04 与 /calculator 都只读这里，
// 构造上不可能分叉；**前端不得再存在第二张手写价表**（改价 = 后端改价 + 重新生成，
// 校验走 `pnpm check:public-rate-card`）。
// 公开面只发布「声明的负载 → 发布价」：档位、卡数、卡型、费率、乘数、窗口秒数
// 一个都不在产物里（后端 `test/public-rate-card.test.ts` 钉这条）。发布价是**起价**：
// 后端按每个规格档**最轻**的实测形态计价，所以公布价不会高于控制台对同档任何模型的
// 报价；平台**没有实测**的负载不发布价（产物里是空），页面回落到「按需报价」——
// 那正是控制台会答「暂不可售」的负载。控制台的报价才是承诺（ADR-0074，gh #261）。
// 三条阶梯（模型规模 / 上下文 / 并发）就是报价路径的同一组量化档：读者的声明
// **向上取整**到最近的一档，三轴都向上取整。
/**
 * 公开价目表的**版本日期** —— 这一代价格是哪天发布的。
 *
 * 生成物自带（后端 `scripts/public-rate-card.ts` 写，内容不变则日期不变）：读者
 * 看到的是缓存里的那一代页面，没有这个日期就分不出自己看的是不是现价（gh #63-③）。
 * 日期不是构建日 —— 构建日每次都变，说不了价格的事。
 */
/**
 * 落地页价目表声明的假设负载 —— 表里那一列价是在这个上下文与并发下成立的。
 * 表头必须写明这个假设，否则读者会把「7B 那一行」当成「任何 7B 任何上下文」的价。
 */
/**
 * 声明的负载落在哪个发布价类；`null` = 这个负载**没有发布价** —— 要么平台
 * **没有实测**这个负载点（ADR-0074），要么它装不进公开信封。两种情况页面都
 * 回落到「按需报价」，不猜一个数出来。
 */
/**
 * 落地页价目表的一行：某个模型规模在表头声明的假设下的四档价。
 * 表与计算器读的是同一份费率卡（这里与 `publicTierPrices`），两者不可能分叉。
 */
/**
 * 落地页价目表的行 —— **相邻同价档合并成一个规格区间**。
 *
 * 阶梯上有八档模型规模，但公开价按**价类**发布：0.5B / 1B / 3B 落在同一个价类，
 * 逐档列出会把同一行数字在页面上抄三遍（读者看到的是表格在重复自己）。
 * 合并后一行一区间，标签取区间上界（`≤3B`）—— 区间内任何规格的公开价都等于
 * 这一行，所以这一行对区间内每一个规格都成立。
 *
 * 合并是**数据驱动**的（比的是这一档自己的四档价），不写死哪几档相等：改价或改
 * 阶梯都不用动这段代码，价一散开合并自然解开。
 */
/**
 * 公开面能给出的起价 —— 全部发布价类里最短与最长两个窗的最低价（首屏「起」的那两个数）。
 * 取的是**类里的最小值**而不是某个负载点的值：不同类之间价格不是单调的（更贵的一档
 * 卡有时反而更便宜），起价必须取全体的最小，否则会漏掉真正最便宜的那档。
 */
/**
 * 起价对应的**声明负载** —— 首屏那句「最轻的负载：包天 ¥112 起」买的是什么。
 *
 * 起价取的是全部价类里的最小值（见 `publicStartingPrices`），而页面只给一个数
 * 时，读者没法把它和价目表对上：把这个数点名到一条可报价的声明负载上，读者就能
 * 照着它去控制台报价（gh #72）。
 *
 * 枚举顺序是（规模 → 上下文 → 并发）从轻到重，返回**第一个**价格等于起价的点：
 * 同样便宜的点可能不止一个，从这个最轻的开始，读者沿三根轴往上加都有明确的价目行。
 * 返回 null = 空费率卡（页面不点名，也不猜一个负载出来）。
 */
```
