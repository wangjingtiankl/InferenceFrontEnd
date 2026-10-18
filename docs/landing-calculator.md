---
doc-type: decision-record
status: landed — 点值按 §2.1 的规则取，页面按 §3 的条件发句（改动面 = 下面两节的常数块与规则段）
paths-scope: frontend
last-verified: 2026-10-18
verified-against: 428cece730f9d879b503f6f284c7a8f1d17d1c08
---

# 「算账」计算器 `/calculator`（GH #189）

GTM 计划 `Togence 90 天营销计划` §6 lever 1「定价计算器作为获客资产」的落点。
产品仓 issue：[GH #189](https://github.com/wangjingtiankl/InferenceAndTrain/issues/189)。

## 0. 形态与纪律

- **落位**：独立公开页 `/calculator`（英文 `/en/calculator`，同一组件、语言由 URL 决定），
  不再占落地页图号。落地页只留两个入口：`#pricing` 卡内的示例账盒 + 「打开算账计算器」
  （`src/pages/landing/pricing.tsx:HOOK_EXAMPLE`），以及用例目录起价行的「算你的配置」
  （`UseCaseDirectory`）。页面与 chrome 见 `src/pages/Calculator.tsx`。
  钩子与页面共用同一个派生面 `monthlyComparison`（`src/lib/tcoCalculator.ts`）：公式只落
  一次，两处显示的倍数与价格必然同口径、同取整（`formatCnyWhole`）。
- **返回落地页**：页顶的「‹ 返回落地页」在带 `CALC_ENTRY_STATE`（`landing/shared.tsx`）的入口
  进来时是真回退（`navigate(-1)`，历史偏移还在）；直链/新标签打开时退回普通 `<a href="/">`，
  保住中键新开。同文档回退时浏览器只对着懒挂载的骨架屏复原滚动（实测离开 4200 → 回来 942），
  所以入口 `onClick` 把偏移写进 `SK.landingScroll`（sessionStorage，一次性），`Landing` 重挂载时
  消费一次。漏标记/漏 `onClick` 不报错，只会静默回到页首 —— 由 `calculator-surface.test.ts` 钉住。
- **公开且无业务 API**：五个输入全部在浏览器里算，不取数，**页面上每个数字都不经网络**。
  原因是控制面两个价格端点都挂 `requireUser`（`POST /api/sizing/quote`、`GET /api/deployments/reserved/packages`），
  未登录的获客面调不到；包价因此**静态内置**在 `src/lib/reservedPackages.ts`。
  允许的控制面调用只有两类，且都不参与任何数字：会话探测（与 `Landing.tsx` 同款 `refresh()`，
  只用来决定页顶 CTA 是「注册」还是「控制台」），以及匿名漏斗信标（§5 —— 只写不读、
  不计费、不含数字与身份的一次点击一行）。这条纪律由 `src/pages/calculator-surface.test.ts` 钉住。
- **禁止竞品单价对比**：本节的对照只有两列 ——「自建」与「我们」。不出现任何第三方的
  产品名或单价表；自建侧的 GPU 月租只以「公开按需挂牌的月租点值」出现，**且必须报来源**
  （取法 / 基准月 / FX / 样本构成），不派生区间（§2.1）。
- **结论句是有条件的**：`ratioNote` 只在自建现金合计 ≥ 同容量包月价时出现，绑定**读者当前
  填的月租**（§3）。破线格子上它不出现，也**不代之以任何反向陈述**；六项明细与两个合计永远
  在屏上——那是这条条件唯一可核的凭据。破线所需月租**不上页**。
- **成本只作佐证**：结论句落在「省心 / 全流程」（迁移工作量 + 全含价），不落在「最便宜」。
- **价格面**：只走时长档全含价（`src/lib/reservedPackages.ts`，即 §3a 的 Track B）。
  内部卡时费率不出现在任何地方 —— 包价 ÷ 窗口 ÷ 档位乘数可反推 source 成本，所以窗口秒数
  与档位乘数**也不在前端**，只在 `src/lib/reservedPackages.test.ts` 里做复核。

## 1. 输入 / 输出契约

| 输入 | 取值 | 用途 |
|---|---|---|
| `stack` 你现在怎么跑 | `public-api` / `cloud-gpu` / `own-server` / `none` | 只影响迁移工作量 |
| `band` 卡带宽 | `24G` / `48G` / `80G` / `96G`（= `SelfHostBand`，有月租点值的那几档） | 自建对照与包价的档 |
| `cards` 卡数 | `1` / `2` / `4`（= `PACKAGE_CARD_COUNTS`） | 同上 |
| `tier` 时长档 | `day` / `week` / `month` / `quarter` | **读者自选**；选中档给价，对照分母恒为包月 |
| `rentCnyPerCardMonth` 自建每卡月租 | 非负数（默认 = 该档点值，可改） | 六项明细与破线判定 |

| 输出 | 内容 |
|---|---|
| 形状与它的四档价 | `band · cards · tier` + 选中档全含价 + 四档价并列表（读者自选时长 ⇒ 比较面是这张表） |
| 迁移工作量 | 三腿人日区间（接入 / 权重与数据 / 验收回归） + 合计 |
| 自建（同容量，一个月） | 六项明细 + 现金合计 + 闲置占比 + 运维占比，与包月价并列；倍数句按 §3 的条件出现 |

**没有非包结论**。判据：`band` / `cards` 由读者选且卡数上界就是 `PACKAGE_CARD_COUNTS`，
所以「超出自助容量」在结构上不可达——它已随容量判定一起退役（§2.2）。

## 2. 口径 A —— 自建月租点值（取数规则）

实现在 `src/lib/tcoCalculator.ts:CALC_ASSUMPTIONS.rentCnyPerCardMonth` 与
`RENT_POINT_VALUE_PROVENANCE`；依据与逐行样本在本仓 `.scratch/landing-pitch/research/`
（96G 两份：`96g-rent.md` / `96g-rent-aws.md`；80G 一份 536 行：`80g-rent.md` + `80g-rows/`）。

### 2.1 规则与四档取值

**canonical 规则 = 点估计中位数**：每条合格挂牌折 ¥/卡时 → 排序 → 取中位数 → ×720h
（`CARD_HOURS_PER_MONTH`）→ 取整到百位落库。FX **6.7220**（CFETS 中间价，2026-10-16），
基准月 **2026-10**。判据是它对样本增删**稳健**：96G 剔任意一行，中位数只在 ¥11,030–¥12,000
之间动，而跨度中点被单行拉动 46%，且永远需要一个没有来源的「上沿」。

- **一行 = 一个挂牌条目**（平台 × 卡型号 × 形态 × 报价）；同一卡的不同形态各算一行。
- **排除优先于准入**：整机超级节点价 / 「起」价 / serverless 三类剔；÷n 节点价**收**（逐行记形态）。
- **准入门槛是一手按需页的确认读数**：不可复现的二手读数不算样本。
- **来源等级随值一起落库**（`RENT_BASIS`）：`sampled` / `magnitude`。页面据此**换一句不同的
  来源文案**——量级值不许渲染成与采样值同一种东西。

| 档 | 落库值 | 未取整点值 | 样本 | 来源等级 | 披露 |
|---|---|---|---|---|---|
| 24G | ¥1,600 | ≈¥2.2/hr | 无行级样本 | `magnitude` | 只能称量级，页面请读者换成自己的挂牌价 |
| 48G | ¥3,000 | ≈¥4.2/hr | 无行级样本 | `magnitude` | 同上 |
| 80G | **¥10,000** | ¥9,986（中位 ¥13.870/卡时） | n=57 条一手挂牌 | `sampled` | 卡型以 **A100-80GB** 主导（A800/H800-80G 境外自报零可租库存）；境内快照明显更低 |
| 96G | **¥12,100** | ¥12,051（中位 ¥16.738/卡时） | n=15 条合格 | `sampled` | **并集口径**：15 行里 9 行是同一张境外卡（RTX PRO 6000 Blackwell SE）；境内 H20 簇单独看中位 ¥7,913（现金比 0.81×） |

⚠️ **96G 是并集口径，不是「96G 的市场价」**：并集读数 ¥11,412、境内 ¥7,913、境外 ¥12,020 三个数
并存，页面只说「样本以境外卡为主，境内挂牌更便宜」，**不得**据此写「96GB 自建更贵」。
⚠️ **旧值 ¥14,000（80G）是跨度中点算的**，那条规则已判死；`docs/landing-copy.md §1`
与任何引用过它的旧文案都不得再把它当已定事实。

**80G-H 判删档**：已发布价照卖（`reservedPackages.ts`），但**没有一手样本就没有点值**，
不进自建对照表。自建侧的纪律是「读者可复算的公开挂牌口径」，编一个数就是把对客声称换成我们的猜测。

**复检节奏**：任一档的倍数落到 **1.15×** 以下即触发重新取数（§3 的矩阵）。今天 48G×4 = 1.131×
与 96G×2 = 1.078× 已在线下 ⇒ **复检可能让今天有结论句的格子变成没有**，这是预期行为不是回归。

### 2.2 已退役的三条推导（别加回来）

| 退役 | 为什么 |
|---|---|
| 参数量 → 卡带宽 / 最低卡数（`paramPlan`） | 「一个模型要几张卡」取决于量化位宽、卸载与上下文，不是公开页能替读者做的题；容量决定在控制台 `POST /sizing/plan`（有显存拆解可核） |
| 峰值并发 → 卡数上调（`streamsPerCard: 8`） | 卡数改由读者选，页面不再替他加卡 |
| 日均 token → 常驻小时 → 时长档 +「量太小不出包」的门 | 折算用的 per-card throughput **从未实测**（后端 `docs/product.md §O5 item 3`）⇒ 任何量级门槛都是无源数字，且这道门今天在误劝退读者。时长档退回**读者自选** |

**估算器不是能力上限**：`minVramMb` / `weightVramGb` / `vramBreakdown` 是当前实现怎么算的，
不是产品做不到什么；拿它反推能力边界会把占位实现写成虚假声称。

## 3. 口径 B —— 自建六项基准与发句条件

`estimateSelfHostCost(cards, rentCnyPerCardMonth)`，按「同容量、一个月」。每一项的口径与来源都印在
页面上（`calculator.shDetail.*`），读者可复算。

| 项 | 口径 | 来源性质 |
|---|---|---|
| GPU 月租 | 读者填的每卡月租（默认 = §2.1 的点值） | 公开挂牌点值，可复算、可改 |
| 运维人力 | 0.25 FTE × ¥25,000/月（工程师月全成本） | 公开招聘行情，非本平台成本 |
| 闲置浪费 | GPU 月租 × 70%（自建无缩容到零） | **拆解项**，已含在 GPU 月租内，不重复计入合计 |
| 驱动与框架维护 | 2 人日/月 × ¥1,200 | 经验值（CUDA/驱动/vLLM 升级） |
| 故障响应 | 1.5 人日/月 × ¥1,200 | 经验值（on-call + 偶发突发） |
| 冷启动 | 20 次/天 × 5 分钟 × 30 天 × 卡时价 | 自建冷启动是自付卡时（我们侧冷启动不计费） |

**边界：自建对照 = 纯 opex 对照，不含硬件购置。** 摊销不进模型：计进去只会让自建更贵，
省略它**不会虚增我们的主张**，只在多卡区让我们更该谨慎（而那三格今天不发结论句）。
这条边界**只在本文件**——不上页：上页它在每格都是净损失。

**破线判定（发句条件）**：`ratio = 自建现金合计 ÷ 同容量包月价`，**`ratio < 1` 时不发那句**。
破线格子不代之以反向陈述（不得写「同容量自建更便宜」），破线所需月租不印在页面上——
读者用屏上的两个数自己算得出来。差额行与倍数句同进同退（它是同一条声称的第二个形式）。

**逐格矩阵**（落库值，`tcoCalculator.test.ts` 的 `守卫：逐格破线判定` 钉死这张表）：

| 组合 | 包月价 | 自建现金 | 倍数 | 运维占比 | 破线所需月租 | 判定 |
|---|---|---|---|---|---|---|
| 24G × 1 / × 2 / × 4 | ¥2,434 / ¥4,867 / ¥9,734 | ¥12,161 / ¥13,872 / ¥17,294 | 4.997× / 2.850× / 1.777× | 86% / 75% / 60% | 结构性不存在 | 有句 |
| 48G × 1 / × 2 / × 4 | ¥5,148 / ¥10,296 / ¥20,592 | ¥13,658 / ¥16,867 / ¥23,283 | 2.653× / 1.638× / 1.131× | 77% / 62% / 45% | ×4 需 ¥2,371 | 有句（×4 在 1.15× 线下） |
| 80G × 1 | ¥16,848 | ¥21,144 | 1.255× | 49% | ¥5,983 | 有句 |
| **80G × 2 / × 4** | ¥33,696 / ¥67,392 | ¥31,839 / ¥53,228 | **0.945× / 0.790×** | 33% / 20% | ¥10,868 / ¥13,311 | **无句** |
| 96G × 1 | ¥16,848 | ¥23,390 | 1.388× | 45% | ¥5,983 | 有句 |
| 96G × 2 | ¥33,696 | ¥36,331 | 1.078× | 29% | ¥10,868 | 有句（余量最小，在 1.15× 线下） |
| **96G × 4** | ¥67,392 | ¥62,211 | **0.923×** | 17% | ¥13,311 | **无句** |

**读法**：不过线的是**卡数轴**，不是某一档 —— 包月价对卡数线性、自建那笔固定运维
¥10,450/月不动，于是「自建更贵」只在每卡毛利越过 ¥10,450 的那段为真（80G 在 1.5 卡、
96G 在 2.2 卡）。同时运维占比随卡数单调下降（86% → 17%）：倍数越大，「差额全在运维人力与
闲置卡时上」越没有对象。**倍数与占比朝相反方向动**，两者不是同一件事的两种说法。

**改动面**：假设值收在 `CALC_ASSUMPTIONS`，取数口径收在 `RENT_POINT_VALUE_PROVENANCE`，
来源等级收在 `RENT_BASIS`。改这三处等于改对客声称，且页面上的每一句来源文案都跟着变。

## 4. 已定：worked example（验收锚点）

- **24G · 1 卡 · 包月 = ¥2,433.61** —— 即档卡时费率（`pricePerGpuSecond`，GH #200 后基准）
  × 720 h × 1.3 时长档乘数 的进位结果（核算所需的常数只存在于
  `src/lib/reservedPackages.test.ts`）。落地页既有「¥112 起」即同表 24G 包天 = ¥112.32。
- 计算器页与落地页钩子的缺省形状：**48G · 1 卡 · 包月** —— 包月 ¥5,148，自建现金合计
  ¥13,658（倍数 2.653×，运维占比 77%）。这三个数同时是落地页示例账盒里那三行
  （`landing.pricing.calcHook.*` + `calculator.ratioNote`），断言在
  `src/lib/tcoCalculator.test.ts`。该形状恒过线 ⇒ 盒子里恒有那句。

## 5. 埋点与口径

**为什么不是访问日志**：落地页 → 计算器是 SPA 客户端导航，不产生 HTTP 请求。nginx / access log
里只有「文档加载」那一条（直链、刷新、首次进入），站内的入口点击在里面根本不存在 —— 而这正是
要量的那一半。唯一的真相只能在浏览器里发，因此复用**已公开、已匿名**的信标
`POST /api/observability/client-events`（`src/lib/report.ts:reportFunnelStep`）。

**三个点位**（`event_kind='funnel_step'`，标签在 `extra->>'step'`）：

| step | 触发处 | 含义 |
|---|---|---|
| `calculator_click_pricing` | `src/pages/landing/pricing.tsx` 入口 `onClick` | 定价卡「打开算账计算器」被点 |
| `calculator_click_uses` | `src/pages/landing/UseCaseDirectory.tsx` 入口 `onClick` | 用例目录「算你的配置」被点 |
| `calculator_view` | `src/pages/Calculator.tsx` 挂载 effect | 页面真被打开（StrictMode 双跑由 2 s 同 step 去重吞掉） |

前两个与滚动交接共用同一个 `onClick`（`landing/shared.tsx:onCalcEntryClick`）—— 一个动作两半，
不会一个改了这个忘了那个。标记缺失不报错，`calculator-surface.test.ts` 按文件数钉死。

**行的形态**：只写不读，不含数字也不含身份。落库列 = `event_kind`、`extra->>'step'`、`path`、
`user_agent`、`app_version`（build id）、`event_id`（客户端 uuid，幂等键）、`occurred_at` /
`received_at`。`org_id`、`message`、`stack`、`request_id`、`trace_id` 一律 NULL —— 匿名获客面没有
会话可归因。`channel`/`source` 也不写：那两列属于 acquisition 归因面（ADR-0037），`acq:` 前缀在
信标入口被拒，这里不去蹭。（传输层面的既有性质，别误读成「请求不带 cookie」：`sendBeacon` 路径按
规范是 credentials include，同源会带 `session` cookie，只有 fetch 兜底显式 `credentials:'omit'`。
这个路由不读会话，改的也只是**落库字段**——没有 orgId，也就没有可 join 的身份。）

**词表怎么钉**：合法 step 的唯一裁定在产品仓 analytics 模块（`FUNNEL_STEPS`）；入口对
`event_kind='funnel_step'` 且 step 不在表内的一律 **400**。规则放在路由 handler 而不是 schema，是因为
`clientEventFactSchema` 必须是 plain object schema（产品仓 observability 模块对它 `.omit({ kind: true })`，
`.refine()` 出来的 ZodEffects 没有 `.omit()`）。前端自己抄一份 `FUNNEL_STEPS`，`eventKind` 由
`EVENT_KIND_PARITY`（`AssertEqual` 对生成的 openapi 类型）钉住 —— 后端 enum 一动，`pnpm typecheck` 即红。

**预算与错误上报双向隔离**：漏斗走独立预算（会话 40 条、同 step 2 s 去重），不吃错误预算
（60 s 窗口 20 / 会话 50），也不被它挤。两个方向各一条断言（`src/lib/report.test.ts`）：崩溃风暴
吞不掉获客数据，刷 step 也压不掉错误上报。

**怎么读**（计数一律用服务端 `received_at`，别信客户端时钟）：

```sql
SELECT extra->>'step' AS step, date_trunc('day', received_at) AS d, count(*)
  FROM analytics_client_events
 WHERE event_kind = 'funnel_step'
 GROUP BY 1, 2 ORDER BY 2 DESC, 1;
```

- 浏览量 = `calculator_view`；点击量 = 两个 `calculator_click_*` 之和，分入口看 step。
- **点击 → 浏览比应当 ≈ 1**。明显低于 1 有两种解释：入口在曝光但没人点进来（改文案），或直链/
  收藏夹占比高（那 `view` 里混着非漏斗流量，比更要往下修）。先用访问日志的 `/calculator` 文档加载数
  把直链那部分扣掉，再下结论。
- **是事件数，不是 UV**：行里没有可去重身份，`count(distinct …)` 无对应列。要 UV 就得引入 cookie
  或访客 id —— 本页不做，这是口径的一部分，不是待补的洞。
- **转化不能 join**：漏斗行 `org_id` 为 NULL，注册（`business_funnel` 的 `signup`，域事件派生，
  不是本页发的）与充值走 acquisition 面，两套行没有公共键。「计算器 → 注册」只能读同期两条曲线的
  同向变化，**不能**声称跟住了同一个人的路径。
- 版本对照用 `app_version`（= build id）分段，比按时间猜发版点准。
  ⚠️ 这个字段此前一直为空：前端发的键叫 `buildId`，ingest schema 里没有它，zod 丢弃未知字段 ——
  2026-10-12 改成 `appVersion`（`src/lib/report.ts:reportBase`），此后才有数据。

**拆分门槛**（承接 GH #189 的裁定「先只做 calculator，量完再决定」）。满 30 天且累计
`calculator_view` ≥ 500 之后复评，**三条同时满足**才动手拆下一节：

1. `calculator_view` 达到落地页文档加载数（访问日志的 `/` + `/en/`）的 1/3 以上 —— 说明这确实是
   一个页面，而不是落地页的一个附属动作；
2. 落地页在去掉该节后有可感的减负（首屏重量或滚动深度指标变化），否则拆了只是把断点搬远；
3. 拆出的那节自带入口点击点位（新 step 进 `FUNNEL_STEPS`），否则拆完等于瞎。

只满足 1：把 §0 的入口做得更显眼，不拆。都不满足：瓶颈不在页面重量，停止拆页。

**本地默认静默**：`.env` 的 `VITE_MOCK="true"` 让整个 `src/lib/report.ts` no-op（信标打给真实控制面，
mock 里没有对应处理）。要在浏览器里看到真上报，得 `VITE_MOCK=false` 起 dev server，
后端前置见 `docs/deploy.md` §7。

## 6. 复核

```bash
pnpm typecheck && npx vitest run src/lib/reservedPackages.test.ts src/lib/tcoCalculator.test.ts src/pages/calculator-rent.test.ts src/pages/calculator-surface.test.ts src/lib/report.test.ts
pnpm check:tokens && pnpm lint
```

- `src/lib/tcoCalculator.test.ts` —— 六项明细的算术、读者改租金后各派生数一起动、
  **逐格破线矩阵**（12 格，含反向用例）与来源等级。
- `src/pages/calculator-rent.test.ts` —— 那对无出处的派生系数（×0.83 / ×1.39）在算账面与全仓
  都不得回来；两份 locale 的月租明细不得再插值区间上下沿；两条来源文案必须插值基准月与汇率。
- `src/pages/calculator-surface.test.ts` —— 取数纪律（无业务 API）、路由与入口回退、钩子只派生。

包价表随产品仓定价变更而变：改 `src/lib/reservedPackages.ts` 的值，测试会用产品仓的
`reservedEndpointPriceCents` 算式（source × 窗口 × 乘数）复核是否一致。

## 7. 已知代价（不消解）

- **算账器失去「我们替你算」的省事感**：读者看到的是「你选一个形状，我告诉你它多少钱、
  自己拼多少钱」，不是「填个参数量我告诉你买哪档」。容量判断移交控制台向导。
- **多卡区没有价格论证了**：80G×2 / ×4 与 96G×4 三格只留包价与自建明细，没有结论句。
- **页面明示这条主张有条件**：常驻作用域行让读者看见倍数句会在某些格子上消失。
  温和的负面，换来的是「我们不印我们背不动的话」。
- **24G / 48G 长期没有行级样本**，与 80G 的 57 行、96G 的 15 行不对称；页面对这两档说的是
  「量级值 + 请换成你自己的挂牌价」，不是采样中位数。
- **收回了两个已经交出去的出口**：参数档与时长档的建议、「量太小别包端点」的劝退。
- **零可观测**：这一轮改动会不会少卖多卡，零用户下无从判断。
