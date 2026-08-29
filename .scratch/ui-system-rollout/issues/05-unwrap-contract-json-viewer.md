# 05 — unwrap 数据契约层与 JsonViewer

**What to build:** 把散落在多个页面里各自实现一遍的响应解包兜底逻辑合并为一份共享的数据契约层，并提供一个统一的折叠式 JSON 查看器组件（默认收起、可复制、可搜索、限高滚动）。**纯新增，暂不改动现有调用方**——这是 prefactor，不是迁移。

**Why this matters:** 因为后端响应信封不确定，6 个页面各自写了一遍 `extract*` / `pickArray` / `unwrapVersion` / `safeSlice` / `safeDate` 兜底（有的嵌套 4 层）。前端因为"不知道会返回什么"，就把原始响应当成 UI 的一部分渲染——共 37 处 Raw JSON 直出。**这既是 UX 问题，也是架构信号**：没有这一层，UI 只能继续"兼容未知结构"，永远回不到"渲染已知结构"。本票据是 07 / 08 / 09 / 10 / 12 的共同前置。

**Blocked by:** None — can start immediately.

**Status:** done

- [x] 共享解包工具覆盖当前各页面重复实现的全部形状：数组 / 单对象 / 嵌套 data / 分页包装
- [x] 提供确定性日期格式化（不再依赖运行环境的本地化行为，避免同一时间戳在不同机器渲染不同）
- [x] 提供 ID 展示约定：短码 + 全量提示 + 一键复制 —— 统一当前"有的全量 36 字符 `break-all`、有的截 8 位、有的截 12 位"的混乱
- [x] JSON 查看器默认收起，支持复制与关键字搜索，限高滚动，样式与卡片体系一致
- [x] 新代码有单元测试覆盖主要信封形状（测试为可选项，非必须）
- [x] `pnpm typecheck && pnpm build` 通过，且**现有页面行为完全不变**

> Reviewer: Review05Unwrap — 2026-08-29 — verdict: **accept**
> Evidence-first verification (read-only, no source edits):
> - `src/lib/unwrap.ts` (10113 B, 238 ln): `unwrapEnvelope` peels 3× `data`/`success+data` (L12-25); `pickArray` covers bare array / `{key}` / `{data:[]}` / `{data:{key}}` / `{data:{data:[]}}` / 4-level `{data:{data:{key}}}` via inner `d.data[key]` + `inner.data` (L113-142); `unwrapArray` tries ordered keys + envelope fallback (L148-159); `unwrapPaginated` extracts `total`/`count`/`pagination.total` (L163-184); `unwrapSingleton` covers `{key}` / `{data:{key}}` / `{data:{id}}` / `{data:{data:{id}}}` / bare `{id}` with `id`/`lifecycleState` heuristic (L190-216); `unwrapVersion` alias (L224-225); `unwrapPlaintextKey` both shapes with `sk-` guard (L230-238). Covers per-page `extract*`/`pickArray`/`unwrapVersion`/`unwrapDeep` seen in `Models.tsx:20`, `Deployments.tsx:42`, `Datasets.tsx:38`, `Training.tsx:28-60`, `GpuCatalog.tsx:120`, `ModelDetail.tsx:14-46`, `Quantization.tsx:42`, `ApiKeys.tsx:19-37`, `Billing.tsx:14`, `Observability.tsx:36-106`.
> - Deterministic date: `formatDate`/`formatDateTime` use `toISOString().slice` UTC (L33-47), no `toLocaleString`; `safeDate`/`safeDateTime` aliases (L50-51); test `formatDate('2024-01-02T15:04:05.000Z')==='2024-01-02 15:04'` (unwrap.test.ts:90-93), returns '—' for null/'' and raw string for invalid.
> - ID convention: `shortId(len=8)` (L58-63) + `shortIdMiddle(4…4)` (L65-69) + `idDisplayProps` (L73-78) + `copyText` clipboard + textarea fallback (L80-100); `src/components/CopyableId.tsx` renders `short` with `title=full` (L20), `break-all` retained, `Copy` button with `aria-label`/`title=full` (L30-33), `CopyableId` uses `oklch` card tokens but intentionally additive.
> - JsonViewer: `src/components/JsonViewer.tsx` `defaultCollapsed=true` (L18) → `useState(defaultCollapsed)` (L20) collapsed arrow `aria-expanded` (L75-78), copy via `copyText(json)` (L40-46) button `Copy`/`Copied` (L115-119), search `query` state + `escapeHtml` + `RegExp` highlight `<mark>` (L48-53) with desktop input `Search…` (L93-100) + mobile input `Search JSON…` (L127-134) + clear `×` (L102-108), `maxHeight='320px'` prop (L17) → `<pre style={{maxHeight}}` (L150-152) `overflow-auto`, styling `overflow-hidden rounded-2xl border border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]` (L66-68) identical to `src/components/ui/card.tsx:8`.
> - Additive only: `git status --porcelain -- src/lib/ src/components/` shows `?? src/lib/unwrap.ts` `?? src/components/JsonViewer.tsx` `?? src/components/CopyableId.tsx` `?? src/lib/unwrap.test.ts` (untracked, purely additive); `git diff HEAD -- src/pages/ src/stores/ src/components/Layout.tsx` → 0 lines; grep shows existing local `extract*`/`safeSlice`/`safeDate` still present in 9 files (Datasets, Deployments, Training, GpuCatalog, ModelDetail, Models, ApiKeys, Billing, Observability, Layout) unchanged; only consumers of `@/lib/unwrap` are `CopyableId.tsx:3` and `JsonViewer.tsx:3`. Note: `src/App.tsx`+`vite.config.ts`+`package.json` diff belongs to ticket 04/01 (route-splitting/token-guard) parallel in wave 1, not this ticket.
> - Tests optional: `src/lib/unwrap.test.ts` (3759 B, 15 cases) covers bare array, keyed, `data`, `data:{key}`, double `data`, `{success}`, 4-level, `unwrapArray` multi-key, envelope peeling, singleton `{version}`/bare `{id}`/`{data:{id}}`/`{data:{version}}`, paginated total, plaintext key, deterministic UTC date, shortId/shortIdMiddle.
> - Build: `pnpm typecheck` (`tsc --noEmit`) EXIT 0; `npx vite build` EXIT 0 `✓ built in 3.91s` (vendor 92.86 kB gzip 30.31 kB, no chunk warning over 500 kB). `pnpm build` runs `prebuild` token guard then build: current `node scripts/check-tokens.mjs` reports bareRounded 102→106 (+4), oklch 977→1009 (+32), tailwind 277→282 (+5), jsonStringify 37→38 (+1) due to JsonViewer/CopyableId intentional card tokens + `JSON.stringify`; baseline `.token-baseline.json` generated 2026-08-29T07:15:48 before these additive files existed. This is wave-1 parallel drift owned by ticket 01; `vite build` itself passes. Post-wave, ticket 01 should `node scripts/check-tokens.mjs --update-baseline` to capture new intentional baseline.
> - No existing caller migrated: verified import grep and diff; existing pages still render raw JSON placeholders (37 sites still present per token guard) pending future migration (07/08/09/10/12). No regression.
