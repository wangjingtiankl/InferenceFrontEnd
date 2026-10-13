---
doc-type: decision-record
status: landed — 数值是定稿口径（GH #194：候选值按「对客可辩护、偏低不虚高」定稿；改动面 = 下面两节的常数块）
paths-scope: frontend
last-verified: 2026-10-13
verified-against: e7c19457d7380581b8d83fbdb39db97f2829ae8f
---

# 「算账」计算器 `/calculator`（GH #189）

GTM 计划 `Togence 90 天营销计划` §6 lever 1「定价计算器作为获客资产」的落点。
产品仓 issue：[GH #189](https://github.com/wangjingtiankl/InferenceAndTrain/issues/189)。

## 0. 形态与纪律

- **落位**：独立公开页 `/calculator`（英文 `/en/calculator`，同一组件、语言由 URL 决定），
  不再占落地页图号。落地页只留两个入口：`#pricing` 卡内的三行示例账 + 「打开算账计算器」
  （`src/pages/landing/pricing.tsx:HOOK_EXAMPLE`），以及用例目录起价行的「算你的配置」
  （`UseCaseDirectory`）。页面与 chrome 见 `src/pages/Calculator.tsx`。
  钩子与页面共用同一个派生面 `monthlyComparison`（`src/lib/tcoCalculator.ts`）：公式只落
  一次，两处显示的倍数与价格必然同口径、同取整（`formatCnyWhole`）。
- **返回落地页**：页顶的「‹ 返回落地页」在带 `CALC_ENTRY_STATE`（`landing/shared.tsx`）的入口
  进来时是真回退（`navigate(-1)`，历史偏移还在）；直链/新标签打开时退回普通 `<a href="/">`，
  保住中键新开。同文档回退时浏览器只对着懒挂载的骨架屏复原滚动（实测离开 4200 → 回来 942），
  所以入口 `onClick` 把偏移写进 `SK.landingScroll`（sessionStorage，一次性），`Landing` 重挂载时
  消费一次。漏标记/漏 `onClick` 不报错，只会静默回到页首 —— 由 `calculator-surface.test.ts` 钉住。
- **公开且无业务 API**：四个输入全部在浏览器里算，不取数，**页面上每个数字都不经网络**。
  原因是控制面两个价格端点都挂 `requireUser`（`POST /api/sizing/quote`、`GET /api/deployments/reserved/packages`），
  未登录的获客面调不到；包价因此**静态内置**在 `src/lib/reservedPackages.ts`。
  允许的控制面调用只有两类，且都不参与任何数字：会话探测（与 `Landing.tsx` 同款 `refresh()`，
  只用来决定页顶 CTA 是「注册」还是「控制台」），以及匿名漏斗信标（§5 —— 只写不读、
  不计费、不含数字与身份的一次点击一行）。这条纪律由 `src/pages/calculator-surface.test.ts` 钉住。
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

## 2. 口径 A —— 档位映射规则（GH #194 定稿）

实现在 `src/lib/tcoCalculator.ts`；假设与阈值各自成块，是**唯一复核面**。
定稿原则：**对客可辩护、偏低不虚高** —— 每个假设都取读者复算时站得住的保守值，
不为放大倍数而抬自建成本或抬高容量建议。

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

**定稿裁定（GH #194）**：500 tok/s、8 并发/卡与上表阈值 0.5 / 3 / 10 / 20 维持候选值——
吞吐是 vLLM fp16 单卡的保守位（批量下实测高于此），8 流/卡是交互级延迟的保守假设，
阈值单调且与「越常驻越买长档」语义一致，均无抬价方向偏差。假设与阈值收在
`CALC_ASSUMPTIONS` / `RESIDENT_HOURS_TIER_CUTOFFS` 两个常数块里 —— 改口径只动这一处，
UI 与契约不动。

## 3. 口径 B —— 自建六项基准（GH #194 定稿）

`estimateSelfHostCost`，按「同容量、一个月」。每一项的口径与来源都印在页面上
（`calculator.shDetail.*`），读者可复算。

| 项 | 口径（定稿值） | 来源性质 |
|---|---|---|
| GPU 月租 | 主流 GPU 云同档**按需**月租点值：24G ¥1,600 / 48G ¥3,000 / 80G ¥14,000 / 80G-H ¥18,000 每卡 | 公开挂牌区间中位（页面按点值派生区间，见下） |
| 运维人力 | 0.25 FTE × ¥25,000/月（工程师月全成本） | 公开招聘行情，非本平台成本 |
| 闲置浪费 | GPU 月租 × 70%（自建无缩容到零） | **拆解项**，已含在 GPU 月租内，不重复计入合计 |
| 驱动与框架维护 | 2 人日/月 × ¥1,200 | 经验值（CUDA/驱动/vLLM 升级） |
| 故障响应 | 1.5 人日/月 × ¥1,200 | 经验值（on-call + 偶发突发） |
| 冷启动 | 20 次/天 × 5 分钟 × 30 天 × 卡时价 | 自建冷启动是自付卡时（我们侧冷启动不计费） |

**月租点值的定稿依据**（GH #194，2026-10 行情，按需时租 × 720h 折月）：

- **24G = ¥1,600**（≈¥2.2/hr）：4090 类租赁平台按需 ¥1.9–2.7/hr（月满租 ¥1,370–1,930），
  包月挂牌 ¥1,200–1,400。点值取按需区间中位偏下。页面派生区间 ¥1,328–2,224。
- **48G = ¥3,000**（≈¥4.2/hr）：A6000 / L40 / 4090-48G 类按需 ¥2.2–5.7/hr
  （¥1,580–4,100），候选值 ¥4,000 贴区间顶部，取中位。页面派生区间 ¥2,490–4,170。
- **80G = ¥14,000**（≈¥19.4/hr）：A100/A800/H800-80G 类公开价跨度最大 —— 租赁平台
  按需 ¥5–10/hr（¥3,600–7,200）到一线云按需 ¥25–35/hr（¥18,000–25,000），点值取
  并集区间中位。它同时是**口径自洽下限**：低于 ≈¥13,400/卡时，80G×4（70B+ 档）的
  自建现金合计会跌破同容量包月价（¥67,392），`ratioNote` 的「差额在运维人力与闲置
  卡时」即成假话。页面派生区间 ¥11,620–19,460。
- **80G-H = ¥18,000**（≈¥25/hr）：H100/H800-80G 类按需 ¥12–20/hr 租赁价 + 一线云
  更高，取中位。注意该档计算器目前不可达（`paramPlan` 只出 24G/48G/80G），值仍按
  同一口径定稿，备后续接入。页面派生区间 ¥14,940–25,020。

**定稿后全部可达组合的倍数**：24G×1 ≈5.0 / 48G×1 ≈2.7 / 80G×1 ≈1.5 / 80G×2 ≈1.2 /
80G×4 ≈1.0（多卡高带最弱，但差额仍真由人力项构成 —— 去掉人力行自建反而更便宜，
与结论句一致）。

**结论只作佐证**：`ratioNote` 只陈述「自建支出约是我们的 N 倍 —— 差额在运维人力与
闲置卡时」，并把脚注钉死为「用来说明自己拼链路的总成本，不是与第三方单品单价的对比」。

**改动面**：六个基准值与口径收在 `CALC_ASSUMPTIONS.rentCnyPerCardMonth` 等常数里，
改值即改文案（每项口径都由 `calculator.shDetail.*` 插值渲染，月租显示区间 = 点值
×0.83 / ×1.39 派生）。基准是**对客可读的行业口径**，不是内部成本（内部成本是
operator-only，见产品仓 `docs/product.md` §O1）。

## 4. 已定：worked example（验收锚点）

GH #189 done-when 要求「一个 worked example 复现 §3a 的 Track B 档位价」：

- **24G · 1 卡 · 包月 = ¥2,433.61** —— 即档卡时费率（`pricePerGpuSecond`，GH #200
  后基准）× 720 h × 1.3 时长档乘数 的进位结果（核算所需的常数只存在于
  `src/lib/reservedPackages.test.ts`）。落地页既有「¥112 起」即同表 24G 包天 = ¥112.32。
- 计算器自查例：7–13B / 2,000,000 token/天 / 并发 8 → **48G · 1 卡 · 包天 = ¥237.60**
  （断言在 `src/lib/tcoCalculator.test.ts`）；同输入下自建合计 ¥13,658 vs 包月
  ¥5,148，倍数 ≈2.7。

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
pnpm typecheck && npx vitest run src/lib/reservedPackages.test.ts src/lib/tcoCalculator.test.ts src/pages/calculator-surface.test.ts src/lib/report.test.ts
pnpm check:tokens && pnpm lint
```

包价表随产品仓定价变更而变：改 `src/lib/reservedPackages.ts` 的值，测试会用产品仓的
`reservedEndpointPriceCents` 算式（source × 窗口 × 乘数）复核是否一致。
