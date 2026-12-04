---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0315-landing-navigation-and-content-structure-are-machine-guarded.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: eeb5efd2d37bf9d62f48e0c6cf8f556f38f29eb365ab996f2a48ed7f4960658d
---

# Frontend ADR-0315: Landing navigation and content structure are machine-guarded

## Context

Public-page regressions in locale links, section numbering, announcement fallback, retired demo vocabulary, and documented locale keys previously passed builds because they were semantic copy or navigation defects rather than type errors.

## Decision

The top navigation is the sole public docs exit and uses PublicLink; desktop and mobile share NAV_LINKS. Section numbers are derived and contiguous, closing is excluded, announcement CTA targets stay on the public allowlist, retired demo and trial terms are banned even in negations, and documented public locale keys are contracts with ordered-path lookup plus an explicitly asserted retired-key list.

## Consequences

Tests must supply array-returning translation stubs and a minimal matchMedia polyfill, must not treat code-sample paths as rendered spec copy, and must fail when a documented key disappears, a retired key returns, a section writes its own literal number, or a public link loses its locale prefix.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing-announcement.test.tsx:1`, `src/pages/landing-announcement.test.tsx:2`, `src/pages/landing-announcement.test.tsx:3`, `src/pages/landing-announcement.test.tsx:22`, `src/pages/landing-announcement.test.tsx:23`, `src/pages/landing-announcement.test.tsx:49`, `src/pages/landing-announcement.test.tsx:50`, `src/pages/landing-announcement.test.tsx:129`, `src/pages/landing-announcement.test.tsx:130`

```text
// Landing 顶公告条 — 公开面（未登录可读）：公告接口取置顶条目渲染，
// 失败/为空静默回退静态文案（不在访客面前亮错误态）；关闭态按公告 id 记
// sessionStorage，新 id 照常出现。整页挂载时效果组件与 auth refresh 全部 stub。
// 按次卡的 spec 块要整段数组（returnObjects）—— 这个假 t 也得给得出数组，
// 否则把 key 串当数组 map 会在挂载阶段炸掉。
// jsdom 没有 matchMedia —— Landing 的 hero demo / theme 用它读
// prefers-reduced-motion / prefers-color-scheme，最小 polyfill 返回 false。
// CTA 走公开面白名单（toPublicPath）—— 落地页公告栏在登录之前渲染，
// 指向控制台深链的条目对匿名读者是死链。
```

### `src/pages/landing-demo-surface-copy.test.ts:1`, `src/pages/landing-demo-surface-copy.test.ts:4`, `src/pages/landing-demo-surface-copy.test.ts:5`, `src/pages/landing-demo-surface-copy.test.ts:6`, `src/pages/landing-demo-surface-copy.test.ts:8`, `src/pages/landing-demo-surface-copy.test.ts:9`, `src/pages/landing-demo-surface-copy.test.ts:10`, `src/pages/landing-demo-surface-copy.test.ts:11`, `src/pages/landing-demo-surface-copy.test.ts:32`, `src/pages/landing-demo-surface-copy.test.ts:33`, `src/pages/landing-demo-surface-copy.test.ts:34`

```text
// 公开面「有界 demo 面」词汇守卫（docs/landing-copy.md §2/§3 隐含的主张纪律，
// 事故形态：已作废的「评估面 / 有界 demo 面 / free tier / trial / free tokens」
// 那套销售口径不会以编译错误的形式回来 —— 它是运营改文案时顺手写进去的一句，
// 全绿的构建照样发版，读者的第一印象变成「这是个玩具」。治理只能靠断言钉住。
// 两条纪律：① 公开页零字；② 连否认句（「本页不提供 free tier」）也不许出现 ——
// 否认句把已删的异议请回来，且它本身仍是一个关于 demo 面的断言。
// ⚠ 本套只覆盖 landing.* 与 calculator.* 两个公开命名空间：控制台里「免费额度」
// 之类若有别的措辞由各自的守卫负责；覆盖面扩大前先确认那些文案说的是别的东西。
// 「评估」单列一条是因为它是那套口径的根词（`评估面` 的中心词），而公开面上
// 今天没有任何正当的「评估」用法（评测一律写「评测」）。若将来确有一句必须用，
// 该做的是把它写进 ALLOWED 白名单并说明理由，不是放宽正则。
```

### `src/pages/landing-doc-keys.test.ts:1`, `src/pages/landing-doc-keys.test.ts:3`, `src/pages/landing-doc-keys.test.ts:4`, `src/pages/landing-doc-keys.test.ts:5`, `src/pages/landing-doc-keys.test.ts:6`, `src/pages/landing-doc-keys.test.ts:8`, `src/pages/landing-doc-keys.test.ts:9`, `src/pages/landing-doc-keys.test.ts:10`, `src/pages/landing-doc-keys.test.ts:11`, `src/pages/landing-doc-keys.test.ts:12`, `src/pages/landing-doc-keys.test.ts:13`, `src/pages/landing-doc-keys.test.ts:55`, `src/pages/landing-doc-keys.test.ts:88`

```text
// 文档↔代码的键漂移守卫（docs/landing-copy.md / docs/landing-calculator.md 的键名是契约，不是索引）。
// 事故形态：落地页的文案真源是 locale，但**主张分配表与批次记录钉的是键名** ——
// 文档里写着 `landing.pricing.tierNote`，实现里那个键改名或删了，文档不会报错：
// 那行字看着还是对的，主张映射却指空了，谁也看不出来。
// `docs/key-files.md` 是「部分索引」，故意不全；这两份落地页文档里的键名不是索引，是**契约**。
// 三条纪律：
// ① 文档点名的键必须在 locale 里找得到（简写 `mechanism.uc1Foot` 与通配 `landing.*` 按
//    **按顺序的子路径**解析；文件名 `hero.tsx` 与控制台的键 `deployments.desc` 不是这里的键，排除）。
// ② **退役的键**写进 RETIRED 名单，并断言它**确实不存在** —— 名单不是垃圾桶：
//    键复活了（有人加回来）或条目过期了（文档不再提它）都要红。
// ③ 只管**公开面**（`landing.*` / `calculator.*`）。控制台与法务页的键不在范围内 —— 那两页的文档是另一套。
/**
 * 退役的键：文档提到它，是为了说明它已经退场（历史裁决）。
 * 键名 → 为什么退役。
 */
/**
 * 一个键名是不是真的存在：它的各段必须在某个公开键路径里**按顺序**出现。
 * 顺序而不是相邻：文档里 `perUse.spec` 指的是 `perUse.training.spec` 与 `perUse.eval.spec`
 * 两处（中间隔着 training / eval）—— 文档的简写本来就允许中间跳段，但顺序不能乱。
 */
```

### `src/pages/landing-nav.test.tsx:5`, `src/pages/landing-nav.test.tsx:6`, `src/pages/landing-nav.test.tsx:7`, `src/pages/landing-nav.test.tsx:72`, `src/pages/landing-nav.test.tsx:81`, `src/pages/landing-nav.test.tsx:104`, `src/pages/landing-nav.test.tsx:130`

```text
// 2026-10-18 终态：`/docs` 是顶栏导航里唯一一个公开路由出口，走 PublicLink —— 上面那个
// 事故正是本套第一条断言要挡的（语言前缀必须跟着当前 URL 变）。/calculator 的真出口
// 在块 03 算账盒，不在本套范围。
// act(async) 的隐式 await 已排空微任务队列 —— 公告查询的 settle 不需要额外定时器。
// 顶栏与移动端抽屉共用同一份 NAV_LINKS — 抽屉挂载即渲染，两个 href 一起取。
// `/en` 变体与中键新开在纯文本上都不成立。现在 /docs 回到顶栏导航，走 PublicLink。
// 收尾块没有图号，也没有读者需要跳回去的位置 —— 不该出现在锚点列里。
```

### `src/pages/landing-section-index.test.ts:1`, `src/pages/landing-section-index.test.ts:2`, `src/pages/landing-section-index.test.ts:10`, `src/pages/landing-section-index.test.ts:11`, `src/pages/landing-section-index.test.ts:19`, `src/pages/landing-section-index.test.ts:20`

```text
// 落地页图号（01–04）的单源约束 — LANDING_SECTIONS 是节序与图号的唯一真源，
// railSections 与四处 <SectionHeader index> 都从 sectionIndex() 派生。
// 本套守住两件事：① 每个 section 组件确实从真源取号，而不是再写一份字面量；
// ② 图号连续且与数组序一致（重排数组即重编号，不会留洞）。
// 收尾块 `closing.tsx` 不在此列：它不是读者的第 N 个决定，没有图号（content.ts 里
// LANDING_SECTIONS 的注释与 hero 同一条理由），因此不取号也不该取号。
```
