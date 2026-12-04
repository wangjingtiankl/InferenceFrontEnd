---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0306-the-public-calculator-publishes-arithmetic-without-machine-or-capacity-claims.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 85a6eed07df3b0a1c5dd68bbbf331191645fc5be5f516fb92fc126f91f8350c9
---

# Frontend ADR-0306: The public calculator publishes arithmetic without machine or capacity claims

## Context

The calculator is an anonymous comparison surface for a declared workload. Authenticated reserved quoting is unavailable to anonymous readers, so published prices come from the generated public rate card while session and funnel calls do not participate in arithmetic.

## Decision

Only generated, measured public prices are shown; an unmeasured workload receives quote-request copy rather than a guessed number or dead dash. The self-host side accepts only the reader total monthly cost, ratio and difference claims appear only when the published comparison supports them, displayed amounts use one integer-yuan rounding basis, and capacity decisions remain in the authenticated deployment wizard. Return navigation uses history only when a marked landing-page entry exists.

## Consequences

The public page must expose no machine form, internal rate, or capacity verdict. Screen arithmetic must remain reproducible from the six visible line items, missing self-host input means no total rather than zero, and rate-card changes require backend regeneration rather than local constants.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/calculator-price-fallback.test.tsx:1`, `src/pages/calculator-price-fallback.test.tsx:2`, `src/pages/calculator-price-fallback.test.tsx:3`, `src/pages/calculator-price-fallback.test.tsx:4`, `src/pages/calculator-price-fallback.test.tsx:6`, `src/pages/calculator-price-fallback.test.tsx:7`, `src/pages/calculator-price-fallback.test.tsx:8`, `src/pages/calculator-price-fallback.test.tsx:21`, `src/pages/calculator-price-fallback.test.tsx:29`, `src/pages/calculator-price-fallback.test.tsx:35`, `src/pages/calculator-price-fallback.test.tsx:72`, `src/pages/calculator-price-fallback.test.tsx:83`

```text
// /calculator 的「装不下就不给数」纪律（ADR-0052 §公开面 / docs/landing-calculator.md）：
// 读者声明的负载若在平台公开的负载包络之外，页面**不给数**，也不写破折号 ——
// 破折号是死数，读者看不出是装不下还是页面坏了。回落语是「按需报价」，
// 同时倍数句与差额一起撤下（没有分母就没有倍数）。
// ⚠ 自建侧（2026-10-24）：它只由**读者自己填的月成本**决定，默认留空 ——
// 没填时自建侧是「—」，不是 ¥0。所以这一份的每个用例都要先填那个数，
// 否则断言会落在「还没填」的状态上，而不是落在它要钉的那件事上。
// 假 t 吐 key 名 —— 断言落在「这个面渲染了哪句话」上，而不是落在文案上
// 匿名漏斗计数会真的发请求；本页的数字一个都不经网络，这里把它掐掉。
// jsdom 没有 matchMedia —— 主题开关读它。
/** React 的受控 <select>：必须走原生 value setter + change 事件，否则 React 的值追踪会吞掉这次改动。 */
/** React 的受控 <input>：同上，走原生 setter + input 事件。 */
```

### `src/pages/calculator-selfhost-cost.test.ts:1`, `src/pages/calculator-selfhost-cost.test.ts:4`, `src/pages/calculator-selfhost-cost.test.ts:5`, `src/pages/calculator-selfhost-cost.test.ts:6`, `src/pages/calculator-selfhost-cost.test.ts:7`, `src/pages/calculator-selfhost-cost.test.ts:8`, `src/pages/calculator-selfhost-cost.test.ts:9`, `src/pages/calculator-selfhost-cost.test.ts:11`, `src/pages/calculator-selfhost-cost.test.ts:12`, `src/pages/calculator-selfhost-cost.test.ts:13`, `src/pages/calculator-selfhost-cost.test.ts:15`, `src/pages/calculator-selfhost-cost.test.ts:16`, `src/pages/calculator-selfhost-cost.test.ts:17`, `src/pages/calculator-selfhost-cost.test.ts:25`, `src/pages/calculator-selfhost-cost.test.ts:38`

```text
// 自建侧的输入纪律守卫（docs/landing-calculator.md §2.1，裁定 2026-10-18，
// 自建侧现在只有**一个数**：读者自己那套每月要花多少钱。没有卡型、没有卡数、没有每卡
// 月租、没有挂牌点值 —— 读者填的是他自己的数，我们不再替他取数。于是：
//   ① 取数机制整体退场（点值表 / 来源等级 / 基准月 / FX）不许从任何一处回来；
//   ② 派生系数不许回来：那对 2026-10-18 之前就存在的 `×0.83` / `×1.39` 把一个点值
//      渲染成一个区间，那两个数没有任何来源，读者按它们核不出任何东西；
//   ③ 读者侧的数字不许有第二个来源 —— 屏上出现的每一个数都能在明细里被复算。
// 全仓那条扫的是**乘法语境**（`× 0.83` / `* 1.39`）而不是裸字面量：仓里本来就有同形的合法
// 数字（控制台空态那句 `acc 0.71 → 0.83`、SVG 里的路径坐标），裸字面量扫描会把
// 守卫变成噪声；乘法语境才是「拿点值派生第二个数」这个动作本身。
// ⚠ 这份守卫扫的是**形状**（源码里的键 / 常量 / 输入框）与**取数机制**，不是文案里的
// 机器词汇 —— 那些词由 `landing-pitch-copy.test.ts` 管（locale 是整本进 bundle 的，
// 读者看得见）；源码注释里写明「我们不说这些词」是合法的。
/** 算账面的源码（跟着文件走：新增一个算账页面而漏进这张表时，本守卫要能被看见）。 */
/** 乘法语境：把设备成本（或任何数）乘/除这两个系数 = 那对派生区间回来了。 */
```

### `src/pages/calculator-surface.test.ts:1`, `src/pages/calculator-surface.test.ts:2`, `src/pages/calculator-surface.test.ts:3`, `src/pages/calculator-surface.test.ts:4`, `src/pages/calculator-surface.test.ts:5`, `src/pages/calculator-surface.test.ts:6`, `src/pages/calculator-surface.test.ts:7`, `src/pages/calculator-surface.test.ts:8`, `src/pages/calculator-surface.test.ts:16`, `src/pages/calculator-surface.test.ts:48`, `src/pages/calculator-surface.test.ts:55`, `src/pages/calculator-surface.test.ts:61`, `src/pages/calculator-surface.test.ts:62`, `src/pages/calculator-surface.test.ts:63`, `src/pages/calculator-surface.test.ts:79`

```text
// 算账面纪律守卫（frontend-contract.md §18）：/calculator 与落地页算账钩子都是未登录
// 可访问的获客面，控制面的价格端点（POST /deployments/reserved/quote）
// 挂 requireUser，根本调不到 —— 所以发布价只能由后端生成成静态产物
// （@/lib/publicRateCard.generated，真源见后端 `scripts/public-rate-card.ts`）。
// 唯一允许的控制面调用是会话探测（AuthGate 对公开路径不 refresh，页面自己验一次以决定
// 注册/控制台 CTA —— 与 Landing.tsx 同款），它不参与任何数字。这里拦的是 bare fetch
// 拦不住的：有人把业务取数引进公开页（编译与 lint 都过，只有真人未登录访问时才 401），
// 以及在钩子里重落一遍公式。
/** 页面 + 它依赖的两层纯计算 + 价格真源 + 落地页钩子：整个算账面里都不该出现业务取数。
 *  2026-10-18：钩子从块 04 迁到块 03（与「对照」同块，07 §8），落位文件由
 *  `landing/pricing.tsx` 改为 `landing/compare.tsx`。
 *  2026-10-21：价格真源由手写镜像 `@/lib/reservedPackages` 换成后端生成的
 *  `@/lib/publicRateCard`（公开面不再发布档位 / 卡数 / 卡型）。 */
// 绕过派生面直接取假设或自建合计，就是在屏幕上落出第二份公式
// 两处各自 strip `.00` 会漂移出两个「同一个数」；口径只在 formatCnyWhole 落一次
// 漏返回标记不会报错，只会让 /calculator 的「返回落地页」静默退化成回到页首；
// 漏 onClick 更隐蔽：真回退了但没记偏移（回来还在 942 那种被骨架屏夹住的位置），
// 顺带丢掉那条漏斗计数 —— 落地页→计算器是客户端导航，日志里根本没有这一步。
// 消费端：只在真回退（POP）时跳，PUSH 到 '/' 只清记录 —— 否则陈旧的偏移会劫持页脚那种「回落地页」。
```

### `src/pages/Calculator.tsx:1`, `src/pages/Calculator.tsx:72`, `src/pages/Calculator.tsx:73`, `src/pages/Calculator.tsx:74`, `src/pages/Calculator.tsx:85`, `src/pages/Calculator.tsx:87`, `src/pages/Calculator.tsx:89`, `src/pages/Calculator.tsx:94`, `src/pages/Calculator.tsx:95`, `src/pages/Calculator.tsx:96`, `src/pages/Calculator.tsx:97`, `src/pages/Calculator.tsx:107`, `src/pages/Calculator.tsx:111`, `src/pages/Calculator.tsx:112`, `src/pages/Calculator.tsx:117`, `src/pages/Calculator.tsx:118`, `src/pages/Calculator.tsx:122`, `src/pages/Calculator.tsx:134`, `src/pages/Calculator.tsx:135`, `src/pages/Calculator.tsx:136`, `src/pages/Calculator.tsx:150`, `src/pages/Calculator.tsx:151`, `src/pages/Calculator.tsx:152`, `src/pages/Calculator.tsx:184`, `src/pages/Calculator.tsx:307`, `src/pages/Calculator.tsx:317`, `src/pages/Calculator.tsx:332`, `src/pages/Calculator.tsx:371`, `src/pages/Calculator.tsx:390`, `src/pages/Calculator.tsx:398`, `src/pages/Calculator.tsx:409`, `src/pages/Calculator.tsx:418`, `src/pages/Calculator.tsx:458`

```text
/**
 * /calculator — 公开「算账」页（GH #189，原落地页 06 节）：读者声明一个负载（模型规模 ·
 * 上下文 · 并发）与时长档，并可填自己那套的每月成本 → 该负载的四档发布价 + 自建月成本
 * （六项明细）+ 迁移工作量。
 * **算式纯前端、不取业务数据** —— 控制面的价格端点（`POST /deployments/reserved/quote`）
 * 挂 `requireUser`，未登录的获客面调不到，
 * 发布价因此由后端生成成静态产物（`@/lib/publicRateCard.generated`，真源见
 * `scripts/public-rate-card.ts`）。两处网络例外都不参与任何数字：会话探测
 * （决定 CTA 是「注册」还是「控制台」，与落地页同款）和一次匿名浏览计数
 * （`reportFunnelStep`，读法见 `docs/landing-calculator.md` §5）。
 *
 * 纪律（GH #189 定价裁决 + 2026-10-18 三票裁定 + 2026-10-21 公开面切流）：
 * · 对照基准是**用户自己拼链路的成本**，不是竞品价目表 —— 本页只有「自建」与「我们」两列；
 * · 成本论证只作佐证，不作主张 —— 结论句落在「省心 / 全流程」，不落在「最便宜」；
 * · **倍数句是有条件的**（`MonthlyComparison.ratio` 为 null 就不出现）：自建现金合计低于
 *   同一负载包月发布价的格子上没有这句，也不代之以任何反向陈述；六项明细永远显示，它是这条
 *   条件唯一可核的凭据。判定绑读者当前填的月成本，作用域行随之换写法；
 * · **自建侧不带机器形态**（2026-10-24 裁定）：读者只填**他自己那套每月要花多少钱**一个数
 *   （默认留空 = 自建侧还没有合计，也没有倍数），没有卡型、没有卡数、没有每卡月租 ——
 *   公开面因此不出现任何机器词汇（显存 / 卡型 / 卡数 / 卡时 / GPU）；
 * · **本页不做容量判定**（参数量 / 并发 / 常驻小时三条推导已退役）：「装得下吗」是控制台
 *   预留向导的活（声明需求 → 平台报价），匿名页给不出可核的证；
 * · 价格只走 @/lib/publicRateCard（发布价），内部卡时费率绝不出现；公开面也不出现我们的
 *   档位、卡数与卡型 —— 机器对读者隐身，发布价是**起价**，控制台的报价才是承诺。
 * 假设与口径全在 @/lib/tcoCalculator（唯一复核面）；依据与代价见 `docs/landing-calculator.md`。
 *
 * 公开路由（PUBLIC_PATHS），不进 ROUTE_MANIFEST，不带控制台 Layout。chrome 与 /docs 同款
 * 精简（Logo + 语言/主题 + 一个 CTA，单行页脚），不复刻落地页的公告条与分节导航轨；内容位
 * 顶部给一个「返回落地页」—— 带落地页入口标记时是真回退（navigate(-1)，滚动位置跟着回来），
 * 否则是普通链接。保留 `landing-shell` 坐标纸底色，因为这页的版面是在落地页同一套色板里调出来的。
 */
// 公开路径不走 AuthGate 的 refresh()（见 App.tsx:AuthGate），本页自己验一次会话 ——
// 否则登录用户直连 /calculator 只会看到「注册」而不是「控制台」，页内 CTA 也会错向。
// 同一个 effect 里记一次浏览：这是本页唯一的上报，纯计数、不参与下面任何数字。
// 读者声明的负载 —— 三条阶梯就是发布价的量化档（向上取整）。
// 默认值落在平台**背得动**的一档上：13B · 8K · 8 并发（发布价目表里这一档有价）。
// 计算器的第一屏会直接写「按需报价」（ADR-0074：没有实测就不发布价）。
// 自建侧只有**一个数**：读者自己那套每月要花多少钱。公开面不带机器形态 ——
// 没有卡型、没有卡数、没有每卡月租（那四个显存桶恰好就是平台自己的档位阶梯，
// 印在公开页上等于把我们的能力表发了出去）。默认留空：读者填了自己的数，
// 自建侧才有合计、才有倍数。
// 纯算术、无副作用 —— 每次渲染直接算（比 useMemo 更简单，也没有依赖数组可漂移）。
// 归因：渠道仍是 `landing`（ACQUISITION_CHANNELS 是后端枚举，见 ADR-0042 —— 前端不能
// 自己加一个 'calculator'），用 source slug 把入口面区分出来。
// 金额显示一律取整到「元」：分项之和 == 合计、差额 == 合计 − 包价，屏上算术自洽。
// 取整口径在 @/lib/format（与落地页算账钩子同一函数）。
// 六项明细的口径，逐行取自 CALC_ASSUMPTIONS（假设块是唯一口径来源，读者可复算）。
// 屏上自洽：闲置行是设备月成本的拆解（derived），不参与合计；合计 = 各分项取整后之和，
// 差额 = 显示合计 − 显示包价 —— 两个数都由这里产出，读者按屏幕数字即可复算。
// 读者还没填设备月成本 ⇒ 自建侧没有合计（屏上是「—」，不是 ¥0）。
// 返回位：从落地页入口进来 → 真回退。历史 traversal 自带浏览器滚动复原，落回离开时的
// 位置；push 一条新条目只会落在页首。直链/新标签/书签没有这条历史（state 里没标记）
// → 退回普通链接。页脚那一行保持 <Link>：它是清单（条款/隐私/落地页），href 要能中键新开。
/* 返回位 —— 页头 logo 也指向落地页，但那是个图形不是 affordance；
                本页是从落地页拆出去的，回去的路要写明。吃的是既有 key（页脚同款）。 */
/* 形状与它的四档价 — 时长档由读者自选（页面不再按用量替读者推荐档），
                  所以四档价并列给出，比较面就是这张表。 */
/* 装不下的负载不给数，也不写破折号 —— 破折号是死数，读者看不出是装不下
                        还是页面坏了。公开面不猜价：回落「按需报价」，控制台按读者声明的负载报价。 */
/* 四档价表只在该负载有发布价时出现 —— 装不下时它是一张空表，留着只是空框。 */
/* 自建 vs 我们（同一负载、同一段时长）—— 读者那一侧永远算得出来；
                  我们这一侧没有发布价时写「按需报价」，不写数（破折号是死数）。 */
/* 倍数句只在自建现金 ≥ 同负载包月发布价时出现；破线格子不代之以反向陈述 ——
                    两个合计与六项明细都在屏上，读者自己看得到谁贵。作用域行常驻，它说清
                    这句为什么会没有、以及它跟着哪个租金走。 */
/* 没有发布价就没有「这个负载的包月发布价」可谈，作用域行（它谈的是那句话
                    为什么会撤下）也就无处可指 —— 那一栏写「按需报价」，理由在上面的发布价卡。
                    读者还没填设备月成本时，这句话还没到能发的时候：作用域行改成告诉他填什么。 */
/* 差额随倍数句一起出现：它与倍数是同一条声称的两个形式，
                    破线时印出来就成了「自建更便宜」的反向陈述。 */
/* 六项明细与口径脚注收进折叠区（默认收起）：要复算的读者再展开。 */
/* 全页单一目标：下一步只有「按这个形状去部署 / 注册」一条。容量够不够由
                  注册后的向导判断（那里有显存拆解可核），本页不再给「超出自助容量」的分流。 */
```
