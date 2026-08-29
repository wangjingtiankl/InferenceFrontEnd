# UI/UX 审计报告 Verify + 修订计划

**Verify 对象**：`2026-08-29T03-43-52Z__ui-ux-audit-full-app.md`
**基线 commit**：`f5df33d`（08-29 10:43，审计时的代码状态）
**当前 HEAD**：`5332aa9`（08-29 13:38）＋ `AGENTS.md` 未提交变更
**Verify 时间**：2026-08-29 13:44
**校验口径**：基线源码抽取到 `/tmp/base_src`，与当前 `src/` 用**完全相同的正则**重测，并按代码行数归一化（`src` 7,182 → 10,089 行，+40.5%）

---

## 0. 变更概览

审计后共 3 个提交，全部集中在页面层：

| Commit | 时间 | 范围 | 说明 |
|---|---|---|---|
| `1655b75` | 12:03 | `Training.tsx` `TrainingDetail.tsx` | combobox 提交、分组筛选+计数+URL、Cmd+Enter、复制 ID、UTC 日期、超参表格 |
| `b40b269` | 12:38 | 8 个页面 + `DESIGN.md` | a11y / 状态 / UX 打磨，新增 `pill` 排版 token |
| `5332aa9` | 13:38 | `ApiKeys` `Billing` `Observability` + `utils.ts` | 三页 a11y、状态、UX 加固 |

合计 **+6,968 / −1,645**（14 个页面文件）。

**最关键的结构事实**：三个提交对以下文件的改动量为 **零** ——

```
src/components/**          （Layout.tsx, ErrorBoundary, HealthProbe）
src/components/ui/**       （badge, button, card, input）
src/index.css              （CSS 变量、focus 基线、reduced-motion）
tailwind.config.js         （token、borderRadius、shadow）
index.html                 （字体加载）
package.json               （依赖）
```

**这恰好复现了报告的核心诊断。** 报告说"设计系统停留在 Markdown 里，没有变成 token / 组件 / lint 规则"——这次变更是这句话的实证：在**没有** token 层和组件层兜底的情况下做页面级打磨，结果是把同一套模式又复制了 6,968 行，问题指标随代码量同步增长。

**验证状态**：`pnpm typecheck` ✅ ／ `pnpm build` ✅（557 KB / gzip 145 KB）

---

## 1. 逐条 Verify

图例：✅ 已解决　🔶 部分改善　❌ 未动　⚠️ 相对恶化

### 1.1 原 P0（约 1 周）

| # | 原建议 | 状态 | 证据 |
|---|---|---|---|
| 1 | `<main>` 去白底 + 卡片三级权重 + 阴影分级 | ❌ | `Layout.tsx` 未改动；L347 仍是 `rounded-[24px] border bg-white p-5 shadow-[0_8px_24px_...]`。"三层白"原封不动 |
| 2 | 圆角收敛：`borderRadius` 覆盖，禁 4px | ⚠️ | `tailwind.config.js` **未改动**；裸 `rounded`(4px) **63 → 102**（+62%，快于代码量 +40%）。密度 0.88 → 1.01 处/百行 |
| 3 | 全站 `focus-visible` 基线 + skip-link + landmarks | 🔶 | `focus-visible` 45 → 100 处（覆盖率翻倍，但仍是**逐元素手写**，不是全局基线）；skip-link **0**；`nav`/`aside` `aria-label` 未查到新增 |
| 4 | 颜色 token 化（字面量 → 语义类） | ❌ | `oklch(` 字面量 720 → **994**（+38%）；密度 10.02 → 9.85 处/百行，基本持平。**存量未被消化** |
| 5 | 统一 `Empty/Error/Loading/Toast` | ❌ | `EmptyState` / `ErrorState` / `Skeleton` 组件数均为 **0**；`animate-pulse` 内联在 **10 个**页面文件中，9 → 39 处（+333%） |
| 6 | 统一 H1 尺度 + 补全中文字重 | ❌ | `index.html` **未改动**：serif 仍只有 600/700，中文正文继续合成字重，`"Noto Sans SC"` 仍未加载 |

### 1.2 原 P1（约 2–4 周）

| # | 原建议 | 状态 | 证据 |
|---|---|---|---|
| 7 | 图标系统 + `IconButton` | ❌ | `lucide-react` 0；emoji/Unicode 占位符仍在：`🙈`×1 `👁`×1 `⧉`×1 `◐`×1 `▴`×1 `▾`×2，装饰性 `·`×134 `→`×49（无 `aria-hidden`） |
| 8 | `ListRow` 整行可聚焦可点击 | ❌ | 仅 **1 个**页面文件出现 `tabIndex={0}`/`role="button"`；裸 `div onClick` **85 处**。列表行键盘仍不可达 |
| 9 | 状态反馈升级（toast / ConfirmDialog / `<Button loading>`） | ❌ | `sonner`/toast 0；`ConfirmDialog` 仅 1 处；`Button` 组件未改动，无 loading 态 |
| 10 | 图表化 | ❌ | `recharts` 0，SVG 图表 0。`Billing` 的 usage 数据仍未可视化 |
| 11 | Dashboard 重构 | ❌ | L231 与 L272 仍渲染 `gatewayFetch · Bearer sk-* · /v1/* · SSE streaming`—— **内部 API 细节暴露给终端用户**，第三张卡依旧无数据 |
| 12 | 面包屑 + ⌘K 命令面板 | ❌ | `breadcrumb` 0；`cmdk`/`CommandPalette` 0 |
| 13 | `lib/unwrap.ts` + `JsonViewer` | ❌ | `src/lib/` 下**无** `unwrap.ts`（仅 `api.ts` `authErrors.ts` `constants.ts` `utils.ts`）；Raw JSON 总数 35 → 37，与代码量同步增长 |

### 1.3 原 P2

| # | 原建议 | 状态 | 证据 |
|---|---|---|---|
| 14 | 动效体系 + reduced-motion | ❌ | `prefers-reduced-motion` **0**（未变）；`transition` 8 → 20，其中 `transition-colors` **19/20 = 95%**——仍几乎只有颜色过渡 |
| 15 | 字体自托管 | ❌ | `index.html` 未改动，Google Fonts 无兜底 |
| 16 | 暗色模式 | ❌ | 未动 |
| 17 | 表格组件化 | ❌ | 未动（但 `scope="col"` 从 0 → 14，语义有改善） |
| 18 | 空态插画与引导 | ❌ | 未动 |

### 1.4 ✅ 真正改善了的部分（按代码量归一化后）

| 指标 | 基线 | 当前 | 密度变化 | 判定 |
|---|---|---|---|---|
| `aria-live` | 2 | **25** | +950% | ✅ 加载/错误状态开始可被读屏播报 |
| `role="status"/"alert"` | 4 | **30** | +530% | ✅ 同上 |
| `scope="col"` | 0 | **14** | 从零到有 | ✅ `DeploymentDetail`/`ModelDetail` 表格语义补齐 |
| `aria-hidden` | 6 | **19** | +150% | 🔶 装饰字符开始被屏蔽，但 134 个 `·` / 49 个 `→` 大部分仍裸奔 |
| `focus-visible` | 45 | **100** | +58% | 🔶 覆盖面翻倍，但方式是"手写更多"，不是"一处基线" |
| Tailwind 默认色 | 243 | 277 | **−19%** | 🔶 密度下降，但 `badge.tsx` **7 处** `zinc/emerald/amber/red/blue` 原封不动（组件未改） |
| `<pre` 块 | 14 | 11 | **−44%** | 🔶 Raw JSON 展示容器在减少 |
| `JSON.stringify` | 35 | 37 | **−25%** | 🔶 密度下降 |
| — | — | — | — | — |
| 裸 `rounded` (4px) | 63 | 102 | **+15%** | ⚠️ 恶化 |
| `animate-pulse` | 9 | 39 | **+243%** | ⚠️ 内联骨架屏暴增 |
| `oklch(` 字面量 | 720 | 994 | −2% | ⚠️ 持平 = 存量未消化 |
| `prefers-reduced-motion` | 0 | 0 | — | ⚠️ 仍为零 |

**结论**：三个提交是**扎实的页面级正确性打磨**（表单、筛选、日期、a11y 播报、表格语义），但**没有一条 P0/P1 的结构性建议被落地**，且报告点名的两个"廉价感"指标（4px 锐角、内联骨架）反而随代码量恶化。

---

## 2. 审计后新出现的问题（原报告未覆盖）

### N1. Bundle 557 KB 且完全无代码分割　【新】
`pnpm build` 产出 `index.js 557.02 kB / gzip 145.65 kB`，触发 Vite >500 KB 警告。`App.tsx` 中**无** `lazy()` / `Suspense` / 动态 `import()`——15 个页面全部静态打入单包。
**影响**：首屏需下载全部页面代码，包括 921 行的 Playground 和 947 行的 GpuCatalog。**且这会直接抬高后续 P1 的成本**——Recharts（~40 KB gzip）叠上来会逼近 190 KB gzip。
**必须先做**：路由级 `React.lazy` + `manualChunks` 拆 vendor。

### N2. 页面文件严重膨胀　【新】
`GpuCatalog.tsx` 947 行、`Playground.tsx` 921 行、`Billing.tsx` 845 行、`Observability.tsx` 805 行、`Training.tsx` 704 行。
三个提交让页面总量从 7,182 → 10,089 行，**但没有新增一个共享组件**（`components/ui/` 仍只有 4 个文件，且全部未改）。
**风险**：继续按这个方式迭代，P1 的图标/图表/ListRow 会被复制进 5 个巨型文件里，届时抽取成本翻倍。

### N3. Raw JSON 局部回退　【新】
`TrainingDetail` 1 → **3**，`ApiKeys` 2 → **3**。加固过程中新增了 Raw JSON 暴露。原因是没有 `JsonViewer` 组件，新加的诊断信息只能就地 `JSON.stringify`。

### N4. `AGENTS.md` 存在一处会误导实现的描述　【新】
新增行：`do not read tailwind.config.js vars/fonts verbatim — use existing cn + HSL tokens`。
但本项目用的是 **OKLCH**（`--background: oklch(1 0 0)` 等 16 个变量），不是 HSL。这条规则会让后续改动者找错 token 体系。
**且 `AGENTS.md` 仍然没有任何 UI/设计约束**——没有"禁止硬编码颜色/圆角"的规则，这正是问题不断再生产的原因。

---

## 3. 修订后的计划

### 计划逻辑的变化

原计划是"先收敛存量，再补能力"。**这个顺序现在失效了**，因为：

- 存量从 720 涨到 994，还在涨；
- 页面从 7,182 涨到 10,089 行，且无共享组件；
- 已证明"只改页面层"会让问题指标同步增长。

**新顺序：先冻结增量（lint/守卫）→ 再落地 token 层 → 再抽组件 → 最后补能力。**
不先建防线，边改边涨，永远收敛不完。

另外新增一个硬约束：**先做代码分割，再引图表库**，否则 bundle 会从 145 KB gzip 冲到 190 KB。

---

### 阶段 0 — 建防线（0.5 天，最高优先级）

目标：让问题**停止增长**。这半天的收益高于之前一周的页面打磨。

| # | 动作 | 交付物 |
|---|---|---|
| 0.1 | 新增 `scripts/check-tokens.mjs`，扫描 `src/**/*.{tsx,ts}`，对**新增**违规报错：<br>· 裸 `rounded`（4px）<br>· `oklch(` 字面量<br>· `zinc/emerald/amber/red/blue/slate/gray-*` 默认色<br>· `JSON.stringify` 直接渲染进 JSX<br>以基线快照为 allowlist，只卡增量 | `scripts/check-tokens.mjs` + `baseline-tokens.json` |
| 0.2 | 接入 `package.json`：`"check:tokens": "node scripts/check-tokens.mjs"`，并加入 `pnpm build` 前置 | `package.json` |
| 0.3 | 修 `AGENTS.md` 的 HSL → OKLCH 描述，并补一节 **Design constraints**：禁止裸 `rounded`、禁止硬编码 `oklch(`、禁止 Tailwind 默认色、状态一律走 `stateBadge()` | `AGENTS.md`（已有未提交变更，一并处理） |

**验收**：`pnpm check:tokens` 退出码 0；故意加一处 `rounded` 能被拦下。

---

### 阶段 1 — token 层落地（2–3 天）

| # | 动作 | 触及面 | 预期收益 |
|---|---|---|---|
| 1.1 | `tailwind.config.js` 扩展：语义色（`ink` / `ink-muted` / `ink-subtle` / `line` / `line-strong` / `surface` / `surface-sunken` / `clay` / `sage`）、`boxShadow.paper` / `paper-lg` / `clay-glow`、**覆盖 `borderRadius` 默认值**（`DEFAULT: 0.5rem`，`sm: 0.375rem`，禁掉 4px） | 配置 1 处 | 从机制上禁掉 4px 回潮，比改 102 处更稳 |
| 1.2 | codemod 批量替换 994 处 `oklch(` → 语义类（按值映射：`0.50_0.02_55`→`ink-muted`、`0.92_0.01_75`→`line`、`0.21_0.015_55`→`ink`、`0.98_0.012_75`→`surface-sunken`、`0.58_0.14_35`→`clay`、`0.62_0.07_145`→`sage`） | 全量，`git diff` 可审 | 换肤/暗色只改一层 |
| 1.3 | `badge.tsx` 6 个 variant 全部改用 1.1 的语义色（保留 `stateBadge()` 映射不动） | 1 文件 | 消灭两套色彩体系并存 |
| 1.4 | `index.html` 补 serif 400/500 字重 + 加载 `Noto Sans SC`；`Landing.tsx` 13 处 `font-['Source_Serif_4']` 改为 `font-serif` 语义类 | 2 文件 | 中文不再合成字重；同页不再出现两种中文衬线 |
| 1.5 | `src/index.css` 加全局 focus 基线 + `prefers-reduced-motion` 兜底 | 1 文件 | 删掉散落 100 处手写 `focus-visible:ring-*`；a11y 基线达标 |

**验收**：`pnpm typecheck && pnpm build && pnpm check:tokens`；`rounded` 裸用 = 0；`oklch(` 仅存在于 `index.css`。

---

### 阶段 2 — 共享组件层（3–4 天）

先建组件再继续迭代页面，否则 N2 会持续恶化。

| # | 组件 | 解决什么 |
|---|---|---|
| 2.1 | `EmptyState` / `ErrorState` / `LoadingBlock`（Skeleton） | 10 个页面的 39 处内联 `animate-pulse`；**预计删 300+ 行** |
| 2.2 | `ListRow`（整行可聚焦 + 主/次行信息分层 + hover 反馈） | 85 处裸 `div onClick`；键盘可达性；`Models`/`Deployments`/`Training`/`Datasets` 四页列表统一 |
| 2.3 | `JsonViewer`（默认折叠 + 复制 + 搜索 + `max-h`） | 37 处 Raw JSON；同时消灭 N3 的继续退化 |
| 2.4 | `StatePill`（统一 9 部署态 + 10 训练态呈现） | 与 `stateBadge()` 对齐，去掉页面里的 if/else 色值判断 |
| 2.5 | `<Button loading>` 变体 + `ConfirmDialog` | `disabled:opacity-50` 把 clay 变粉的问题；高危操作二次确认 |
| 2.6 | `skip-link` + `<nav aria-label>` + `<aside aria-label>` + `<main id="main">` | 键盘/读屏导航基线 |

---

### 阶段 3 — 布局与导航（2–3 天）

| # | 动作 | 预期收益 |
|---|---|---|
| 3.1 | `<main>` 去掉 `bg-white / border / rounded-[24px] / shadow` | **一行改动的收益冠军**：消除"白叠白"，层次立刻清晰 |
| 3.2 | `Card` 增加三级权重（`primary` / `default` / `muted`）；Observability/Billing/GpuCatalog 的诊断卡降为 `muted`（虚线边框、无阴影） | 主操作与参考信息分离 |
| 3.3 | 删 `Layout.tsx` rail 底部"最新版本"卡（语义误导 + 2 个多余请求 + 100px 骨架） | 省 2 请求，去误导 |
| 3.4 | 面包屑组件，接入 3 个详情页 | 层级位置可见 |
| 3.5 | 移动端底部栏 9 项 → 5 主 tab + "更多"抽屉；去 `snap-mandatory`，加右侧渐隐 | 可发现性 |

---

### 阶段 4 — 代码分割 + 表现手段（4–6 天）

**顺序不可换**：先 4.1，后 4.2/4.3。

| # | 动作 | 预期收益 |
|---|---|---|
| 4.1 | 路由级 `React.lazy` + `Suspense`（回退用 2.1 的 `LoadingBlock`）+ `manualChunks` 拆 `react`/`query`/`router` vendor | 首屏 gzip 145 KB → 约 45–60 KB；消除构建警告 |
| 4.2 | 图标系统：`lucide-react` 按需引入 + `IconButton`；替换 `🙈👁⧉◐▴▾`；给 134 个 `·` 和 49 个 `→` 补 `aria-hidden` | 消除调性割裂；读屏噪音 |
| 4.3 | 图表：Billing 按日花费/token 折线、Observability 状态分布条、Dashboard 概览 | **美感与信息密度双收的最大单点** |
| 4.4 | 动效体系：路由过渡、进入动画、状态 crossfade；`index.css` 已有 reduced-motion 兜底 | 从"能用的调试台"到"像产品的控制台" |

---

### 阶段 5 — 信息架构与数据契约（3–5 天，可与阶段 4 并行）

| # | 动作 | 说明 |
|---|---|---|
| 5.1 | `lib/unwrap.ts`：把散在 6 个页面的 `extractModels / pickArray / unwrapVersion / safeSlice / safeDate` 合并为一份 | 这是让 UI 从"兼容未知结构"回到"渲染已知结构"的工程前提 |
| 5.2 | 与后端约定 canonical envelope `{ data: T }`，逐步删除客户端多形状兜底 | 需要后端配合，可先做 5.1 隔离 |
| 5.3 | Dashboard 重构：第三张卡改"本月推理花费"（复用已有的 `getBillingRollup`，1 个请求）；Quick start 改 onboarding checklist | 首屏信息价值翻倍；**移除暴露给终端用户的 `Bearer sk-*` / `/v1/*`** |
| 5.4 | 列表行信息分层落地（依赖 2.2）：主行 = 名称 + 状态 + 关键规格；次行 = ID 短码 + 相对时间 | 扫视成本大幅下降 |

---

### 阶段 6 — 打磨（2–4 周后）

字体自托管/子集化（Google Fonts 国内可达性无兜底）· 暗色模式（token 化后成本骤降）· 表格组件化（排序/固定表头/密度切换）· ⌘K 命令面板 · 空态插画与引导流程。

---

## 4. 排期与依赖

```
阶段0 防线 (0.5d)
   └─> 阶段1 token层 (2-3d)  ── 依赖 0.3 的 AGENTS.md 约束
         └─> 阶段2 组件层 (3-4d)  ── 依赖 1.1 的语义色与圆角
               ├─> 阶段3 布局导航 (2-3d)  ── 依赖 2.1/2.2
               └─> 阶段4 分割+表现 (4-6d) ── 依赖 2.1 (Suspense回退) + 2.2
                     └─> 阶段6 打磨
         阶段5 信息架构 (3-5d) ── 依赖 2.2/2.3，可与阶段4并行
```

**关键路径**：阶段 0 → 1 → 2 ≈ **6–8 个工作日**。做完这三段，报告的 P0 全部闭环，且后续所有增量都在防线内。

**每阶段验收门禁**（与 `AGENTS.md` 现有 CI 门一致）：
```bash
pnpm typecheck && pnpm build && pnpm check:tokens
```

---

## 5. 一句话

**三个提交证明了报告是对的，也证明了报告建议的顺序需要调整。**

页面级打磨（`aria-live` 2→25、`scope="col"` 0→14）确实提升了正确性，但因为 token 层与组件层始终缺席，同样的迭代方式让 4px 锐角从 63 涨到 102、内联骨架从 9 涨到 39、Raw JSON 从 35 涨到 37。

所以计划的第一件事不是改任何一个像素，而是**用半天时间建一道防线，让这些数字停止增长**——然后再用 5–7 天把 token 层和组件层补齐。这两步做完，P1 的图标、图表、动效才有地方可放。
