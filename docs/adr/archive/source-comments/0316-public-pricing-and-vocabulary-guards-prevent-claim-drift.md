---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0316-public-pricing-and-vocabulary-guards-prevent-claim-drift.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a39adf5961e29d1932b9cdc2c376b4ffc709c1771d10b10e8de4b01fa534adb4
---

# Frontend ADR-0316: Public pricing and vocabulary guards prevent claim drift

## Context

The landing and calculator locale bundles are public contract surfaces. Tests guard buyer-facing vocabulary, machine-info removal, price-table shape and provenance, sovereignty wording, and the boundary between approved and merely tolerated claims.

## Decision

One shared ban list covers both public pages, including locale keys and reader-side machine terms, with phrase-level and key-level exceptions only. Active concepts have one canonical term, while sovereignty matches must be either approved or explicitly tracked and tracked entries must still match. Price rows collapse repeated size bands into ranges, expose one selected duration at a time, keep unmeasured rows as quote requests, explain hero-versus-table scope before prices, and display the generator content-anchored publication date.

## Consequences

Copy changes cannot silently restore operator jargon, machine capability tables, unqualified sovereignty or zero-retention claims, duplicated synonyms, or stale price framing. The guards are deliberately bounded patterns rather than a substitute for editorial review, and publication dates must change with price content rather than every build.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing-pitch-copy.test.ts:1`, `src/pages/landing-pitch-copy.test.ts:3`, `src/pages/landing-pitch-copy.test.ts:4`, `src/pages/landing-pitch-copy.test.ts:8`, `src/pages/landing-pitch-copy.test.ts:9`, `src/pages/landing-pitch-copy.test.ts:10`, `src/pages/landing-pitch-copy.test.ts:11`, `src/pages/landing-pitch-copy.test.ts:12`, `src/pages/landing-pitch-copy.test.ts:13`, `src/pages/landing-pitch-copy.test.ts:15`, `src/pages/landing-pitch-copy.test.ts:16`, `src/pages/landing-pitch-copy.test.ts:17`, `src/pages/landing-pitch-copy.test.ts:19`, `src/pages/landing-pitch-copy.test.ts:20`, `src/pages/landing-pitch-copy.test.ts:21`, `src/pages/landing-pitch-copy.test.ts:41`, `src/pages/landing-pitch-copy.test.ts:54`

```text
// 推销措辞守卫（docs/landing-copy.md 规则 9：落地页写给买方，不写给运维）。
// 事故形态：白话化是逐键手工做的 —— 下一个改文案的人顺手写回「一价包期 / 上下架 / 首次唤醒」，
// 编译、lint、视觉全都不报错，读者的第一印象又回到「这是给运维看的说明书」。治理只能靠断言钉住。
// 两条纪律：
// ① 已退役的推销措辞不得回到公开面 —— 落地页与算账页都算，两个公开页是同一批读者。
// ② **机器词汇不得进公开面**：ADR-0052 把带宽 / 卡型 / 卡时费率 / 时长乘数 / 窗口秒数撤出
//    公开面；2026-10-24 自建侧的机器形态整体退役（读者只填「自己那套每月成本」一个数），
//    于是**读者自己那侧**的机器词也不再有理由留着 —— 显存 / 卡型 / 卡数 / 每卡 / GPU /
//    卡时 / 租卡 / 选卡 一律不许出现。
// ⚠ 两页现在用**同一张**禁词表（2026-10-24 之前是两张，读者侧那半张是例外）。
// 键名也在射程内：locale 整本静态 import 进 bundle，键名同样发出去
// （`calculator.stack.cloud-gpu` 就是这么把 GPU 泄进产物的）。
// ⚠ 白名单是**键级**的，不是正则的放宽：键级例外讲的是画面本身（画里那台机器叫什么），
// 其余任何键出现「端点 / endpoint」都算回退。hero 右栏那张图换成闭环动画后，
// 画面里不再有端点，这条白名单已随之删除 —— 空白名单是纪律，不是遗漏。
/** 公开面（落地页 + 算账页）共用的禁词表 —— 推销措辞 + 机器词汇，零容忍。
 *
 *  英文的 `card` 要留一个例外：**`rate card`（费率卡）**是发布价那张表的名字，不是机器词
 *  （它印的是不透明价类 c1…cN，不印卡型）。所以用否定后顾把 `rate card` 放行，其余的
 *  `card` / `cards` 一律禁 —— 禁词表宁可精确到短语，也不要拿一个宽泛的词把规范说法误伤。 */
/** 键级白名单：画面本身的名字，不是文案里的推销措辞。
 *  目前为空 —— hero 右栏那张等距线稿换成了闭环动画，画面里不再有端点。 */
```

### `src/pages/landing-pricing.test.tsx:1`, `src/pages/landing-pricing.test.tsx:5`, `src/pages/landing-pricing.test.tsx:6`, `src/pages/landing-pricing.test.tsx:7`, `src/pages/landing-pricing.test.tsx:8`, `src/pages/landing-pricing.test.tsx:10`, `src/pages/landing-pricing.test.tsx:11`, `src/pages/landing-pricing.test.tsx:12`, `src/pages/landing-pricing.test.tsx:83`, `src/pages/landing-pricing.test.tsx:84`, `src/pages/landing-pricing.test.tsx:122`, `src/pages/landing-pricing.test.tsx:123`, `src/pages/landing-pricing.test.tsx:124`, `src/pages/landing-pricing.test.tsx:133`, `src/pages/landing-pricing.test.tsx:137`, `src/pages/landing-pricing.test.tsx:138`, `src/pages/landing-pricing.test.tsx:139`, `src/pages/landing-pricing.test.tsx:154`, `src/pages/landing-pricing.test.tsx:155`, `src/pages/landing-pricing.test.tsx:156`

```text
// 落地页块 04 价目表的形状守卫（2026-10-21 立，同日两次改判：价目表 → 规格区间，
// ① 模型规模阶梯有八档，但公开价按**价类**发布 —— 0.5B / 1B / 3B 落在同一个价类。
//    逐档列出时同一行数字连着抄三遍：读者看到的是一张在重复自己的表。
// ② 5×4 的矩阵一次摊 20 个价格，读者要自己在格子里找「我的规模落在哪一行、这个
//    时长多少钱」。屏上数字是这一块被抱怨过的地方 —— 于是时长档改成读者自己选的一档。
// 这条守卫钉的是**渲染出来的形状**：行数 = 区间的条数、行标签是区间上界、屏上价格
// 数 = 行数（不是行数 × 时长档数）、四个时长档都可切且切了价跟着换、默认档是包天。
// 有人把页面改回 `PUBLIC_SIZE_LADDER.map(...)` 或改回并排矩阵时它会红。
// 平台没有实测的规格档**不发布价**，那一行写「按需报价」（ADR-0074）——
// 它不贡献金额，但那一行仍然在表上（读者要看见自己落在哪一档）。
// gh #63 第 2 问（2026-10-25 决定）：首屏保留全卡最小（¥112），价目表在**表头**
// 写清口径 —— 表里这一列按 32K/8 算，首屏那个数按最轻负载算，两者不是同一点。
// 口径句必须排在价目行**之前**：读者自上而下读，数在前口径在后就已经晚了。
// 口径句自己也要把两处口径的关系说出来（首屏起价按最轻负载算 → 不高于表里任何一行）
// gh #72：首屏的「¥112 起」必须可报价 —— 只说「最轻的负载」读者没法把它和
// 「≤3B ¥225 那一行」对上（同一个价类阶梯上两个不同的声明点）。口径句点名到
// 三个数，读者才能照着去控制台报价。
// gh #63-③（2026-10-25 决定）：价目表上写明这一代价格是哪天发布的 —— 读者看到的
// 是缓存里的那一代页面，没有这个日期就分不出自己看的是不是现价。那个日期来自生成物
// （价格内容不变则日期不变），不是构建日：构建日每次都变，说不了价格的事。
```

### `src/pages/landing-vocabulary.test.ts:1`, `src/pages/landing-vocabulary.test.ts:3`, `src/pages/landing-vocabulary.test.ts:4`, `src/pages/landing-vocabulary.test.ts:5`, `src/pages/landing-vocabulary.test.ts:6`, `src/pages/landing-vocabulary.test.ts:8`, `src/pages/landing-vocabulary.test.ts:9`, `src/pages/landing-vocabulary.test.ts:10`, `src/pages/landing-vocabulary.test.ts:11`, `src/pages/landing-vocabulary.test.ts:13`, `src/pages/landing-vocabulary.test.ts:14`, `src/pages/landing-vocabulary.test.ts:16`, `src/pages/landing-vocabulary.test.ts:17`, `src/pages/landing-vocabulary.test.ts:18`, `src/pages/landing-vocabulary.test.ts:38`, `src/pages/landing-vocabulary.test.ts:45`

```text
// 「同一概念一个词」守卫 —— 公开面的 house vocabulary（docs/landing-copy.md §1 规则 9 的另一半）。
// 事故形态：一个概念在公开面上出现两种说法，读者得自己认出它们是同一件事 ——
// 「时长」叫 term 又叫 window、「我们的价」叫 published price 又叫 what that workload costs、
// 「接口」叫 API 又叫 endpoint。编译器不报错、lint 不报错、快照也不报错，
// 代价全落在读者身上：他在两句话之间做一次翻译。
// 与 `landing-pitch-copy.test.ts` 的分工（两份不重叠）：
//   · 那份管**已退役**的推销措辞（端点 / 一价包期 / 上下架 / 卡时费率…）——不许回来。
//   · 这份管**在用的词**的同义写法：规范说法定了，同义词一律不许再来。
// 判据仍是 §1 规则 9 的那条线：**同一件事只留一个说法**；读者自己那侧的行业口径不在这张表里。
// ⚠ 闸的边界要说清：它只管这张表圈定的同义词，不是同义词探测器 —— 换个没列进来的说法它看不见。
// 发现同义词时：**改回规范说法**（改文案），不要往表里加白名单 —— 白名单是键级的例外，不是词的开路条。
// 例外（键级）：读者**自己那侧**的说法与本概念无关，必须留着 ——
// `landing.compare.self.ops` 的冷启动是自建机房的启动等待，`calculator.sh.coldStart` 与
// `calculator.footnote` 的冷启动是自建侧的基准项。我们侧的「第一次唤醒」不许写成冷启动。
/**
 * 一个概念 = 一个规范说法 + 一组同义写法（禁）+ 键级例外。
 * 例外里的键必须真的含那个词 —— 断言会验这一点：例外过期了就该删掉，不该让它一直挂着。
 */
/** 规范说法：zh / en。用来对着读，不做断言（断言同义写法就够了，钉死文案是另一种东西）。 */
```

### `src/pages/sovereignty-claims.test.ts:1`, `src/pages/sovereignty-claims.test.ts:2`, `src/pages/sovereignty-claims.test.ts:3`, `src/pages/sovereignty-claims.test.ts:4`, `src/pages/sovereignty-claims.test.ts:5`, `src/pages/sovereignty-claims.test.ts:6`, `src/pages/sovereignty-claims.test.ts:7`, `src/pages/sovereignty-claims.test.ts:8`, `src/pages/sovereignty-claims.test.ts:10`, `src/pages/sovereignty-claims.test.ts:11`, `src/pages/sovereignty-claims.test.ts:12`, `src/pages/sovereignty-claims.test.ts:13`, `src/pages/sovereignty-claims.test.ts:24`, `src/pages/sovereignty-claims.test.ts:33`, `src/pages/sovereignty-claims.test.ts:34`, `src/pages/sovereignty-claims.test.ts:35`, `src/pages/sovereignty-claims.test.ts:36`, `src/pages/sovereignty-claims.test.ts:37`, `src/pages/sovereignty-claims.test.ts:38`, `src/pages/sovereignty-claims.test.ts:39`, `src/pages/sovereignty-claims.test.ts:45`, `src/pages/sovereignty-claims.test.ts:82`, `src/pages/sovereignty-claims.test.ts:102`, `src/pages/sovereignty-claims.test.ts:103`, `src/pages/sovereignty-claims.test.ts:104`

```text
// 主权措辞守卫（docs/landing-copy.md §4 的 :82 待裁决项）。后端 ADR-0039 今日只背书两件事实：
// 交付**物件**归租户（适配器/数据集/checkpoint 可取回），以及**私有化部署许可**那条路径上的流量
// 不进我们机房。托管 SaaS 的 prompt 与补全确实经过平台网关 —— 所以「数据不出域」这类句子在落地页
// 上是一个资质级的主张，而我们的资质（专票/算法备案/等保）一件都没有（gh #202 仍 OPEN）。
// 这类措辞漂进新 key 时编译、lint、视觉全都不报错，只有真人读文案时才把它当成承诺。人工记不住，
// 所以钉在这儿：命中的 key 必须 ∈ 已背书 ∪ 已记账；而「已记账」那几项必须**恰好**还在命中，
// 否则白名单会腐烂成谁都能加的通行证。闸只管 PATTERNS 圈定的那两个词族，不管「一切主权含义的
// 表达」—— 换成「留在组织内」这类近义词它就看不见，别把它当文案审校的替身。
// ⚠ 「零留存 / no storage, no logs」是另一类主张，这个闸看不见它：它的依据不在主权边界上，
// 而在后端「永不记 prompt/completion 内容」的硬约束（`docs/architecture.md` §12 第 3 条）与
// `observability/access-log.ts` 只记 method/route/status/ids、无请求体（后端 `docs/product.md`
// §5 verified 列）。改那一段时去核这两处，别拿本页的通过当背书。
/** 摊平成 `landing.mechanism.uc4Foot` 这样的键路径：主张预算按 key 记，不按整本 JSON 记。 */
// zh 不用裸「不出」了事：原 uc6Desc 写的是「语料不能出门」，中间插了个能字，裸词族会漏掉它。
// 「不能出门」这一支 2026-10-21 起在页面上没有用例了（那句改成「语料不能发到公共 API」），
// 但**分支留着**——词族是闸，闸不随今天的文案收缩：下一个写「语料不能出门」的人照样被拦。
// en 收的是 leave 的否定式 + 「stays inside」；cellDM 那种「Data must leave your domain」是在
// 讲公共 API 对手的缺陷，不是我们的主张，落在否定式之外正好放过。
// 撇号收 ASCII 与 U+2019 两种：落地页正文用印刷撇号（`can’t`），只认 `'?` 会让这个闸
// 在一个词上静默失效 —— 改文案的人不必为通过守卫退回 ASCII 标点。
/** 2026-10-18：BACKED 清空，`it('背书名单没有空条目')` 一并退场。
 *
 *  名单曾有两条。① `sovereignty.boundary` 里的「托管流量过我们的网 / 私有化不出你的
 *  边界」那条免责改成零留存三段后，两个词族都不再命中，按「措辞改对就从名单删掉」的
 *  约定退出。② `landing.paths.comp1`（私有化部署 · 流量不出你的边界）随第五块 `paths`
 *  整块退场而消失。
 *
 *  为什么整块退场而不是把徽章搬走：ADR-0039 form (b) 的交付承诺里那半句「含维护」，
 *  唯一依据是维护附件 —— 而附件是一份不在任何仓里的合同文档（后端 licence-format.md
 *  自述 "a contract document, not a file in this repo"）。落地页上留一条无法对仓内任何
 *  东西取证的履约声称，比不写更糟。
 *
 *  DEBT 名单 2026-10-21 也清空了（三项逐条裁决，理由见下）。 */
/** 命中正则但语义与主权无关：按次卡条款里的「不出现单价」是定价句，不是数据边界句。 */
// 不再命中 = 措辞已经改对，那就该同步删掉 DEBT 条目；留着它，下一句越权措辞就伪装成已记账项
// DEBT 今天为空（2026-10-21 三项逐条裁决完），所以这条断言现在空转 —— 但它跟着名单走：
// 名单里再添一条，它就自动恢复，不用谁记得回来补。
```
