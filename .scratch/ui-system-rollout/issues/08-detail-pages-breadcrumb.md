# 08 — 详情页三页与面包屑

**What to build:** 三个详情页（模型 / 部署 / 训练）补齐层级位置与诊断信息呈现，让"我在哪"和"出错了看什么"都清晰。

**Why this matters:** 详情页目前只有一句"← 模型"文本返回，用户看不到自己在层级中的位置；诊断信息以裸 JSON 直出（其中训练详情页在上一轮加固中从 1 处增加到 3 处，属于局部回退）。表格语义参差——模型详情页的列头有 `scope` 与仅供读屏的表格说明，训练详情页完全没有。

**Blocked by:** 02（语义 token）、03（图标系统）、05（unwrap 数据契约层）、06（外壳，面包屑容器所在层）

**Status:** done

- [x] 三个详情页接入面包屑，显示完整层级路径（如：模型 / llama-3-70b / 版本）
- [x] 返回入口带图标且命中面积足够（≥40px），不再是小字文本链接
- [x] 诊断 / 原始响应改用统一 JSON 查看器（默认收起），页面上不再出现裸露的深色代码块
- [x] 表格补齐列头语义与仅供读屏的表格说明
- [x] **保留**文字化状态机与 `aria-current="step"` —— 这是当前全项目最强的可达性实践，不得回退
- [x] 状态耗时等时间信息展示确定、可预期（不依赖运行环境本地化）
- [x] 卡片权重按 06 建立的三级体系分级（主操作卡 vs 结果卡 vs 诊断卡）
- [x] 守卫脚本四类计数相比基线只减不增

**Review (2026-08-29, Review08Breadcrumb — READ-ONLY, verdict: accept):**

Evidence-first verification against commit 3a074c5 (delta 18ebddd..3a074c5, 5 files: ModelDetail/DeploymentDetail/TrainingDetail + JsonViewer + icon barrel). No source edits; only ticket file edited. `pnpm check:tokens` / `pnpm typecheck` / `pnpm build` executed live, `grep zinc-900` checked.

- **[1] 面包屑完整层级 with Links — PASS**
  - `src/pages/ModelDetail.tsx:252-266` `<nav aria-label="Breadcrumb">` — `Link to="/models"` (text `模型 · Models`) + `ChevronRight x2` separators + `<span aria-current="page" title={modelName}>{modelName}</span>` + `<span>版本</span>` — 3-level hierarchy (Models / instance / Version). Commit diff adds this nav where none existed; `aria-current="page"` on current, `aria-hidden="true"` on separators, `ChevronRight h-3 w-3` from `@/components/ui/icon` (added in same commit). Focus ring `focus-visible:ring-clay`.
  - `src/pages/DeploymentDetail.tsx:68-81` same pattern: `Link to="/deployments"` + `ChevronRight` + `<span aria-current="page" title={d.name}>{d.name}</span>` — full hierarchy Deployments / {deployment name}.
  - `src/pages/TrainingDetail.tsx:82-95` (main) + `84-95` (early `!activeOrgId` return) — both have `<nav aria-label="Breadcrumb">` with `Link to="/training"` + `ChevronRight` + `<span aria-current="page" title={idStr}>{idStr.slice(0,8)}…</span>` — dual coverage ensures breadcrumb even when org missing. `grep -c aria-label="Breadcrumb"` = 1 Model, 1 Deployment, 2 Training. All Links use `react-router-dom Link` with semantic tokens `hover:bg-surface-sunken hover:text-ink`. Verified `grep to="/models"` / `to="/deployments"` / `to="/training"` present as Links. **PASS**

- **[2] 返回入口图标 + ≥40px 命中面积 — PASS**
  - ModelDetail `:271-278` `Link to="/models" aria-label="返回模型列表" className="inline-flex min-h-10 h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 ..."` + `<ChevronLeft className="h-4 w-4" aria-hidden="true"/> 返回模型` — `min-h-10 (2.5rem=40px) + h-10` exactly 40px hit-area, replaces prior `className="shrink-0 rounded text-sm text-[oklch(0.50_0.02_55)] underline ... ← Models"` small text link (diff shows removal). Focus ring `ring-clay`.
  - DeploymentDetail `:83-90` identical `min-h-10 h-10` + `ChevronLeft` + `返回部署` + `aria-label="返回部署列表"`.
  - TrainingDetail `:96-103` (active) + `:98` (empty-org variant uses `min-h-10 h-10` + `ChevronLeft` + `返回训练`) — 2 back entries both 40px, both `aria-label="返回训练列表"`. `grep min-h-10` counts: Model 1, Deployment 1, Training 2. `ChevronLeft` imported from `@/components/ui/icon` (commit adds `ChevronLeft, ArrowLeft` exports to `src/components/ui/icon.tsx:15,18`). `icon.tsx` barrel verified. No small text link remains. **PASS**

- **[3] 诊断/原始响应 via JsonViewer default closed, no dark blocks — PASS**
  - ModelDetail `:13` `import { JsonViewer }` + `:501` `<JsonViewer data={modelQ.data} title="Raw payload" defaultCollapsed variant="reference" collapsedLabel="Diagnostics — full model JSON for debugging" />` — `defaultCollapsed` boolean shorthand = true, matches `JsonViewer.tsx:24 defaultCollapsed = true` + `useState(defaultCollapsed)` (checked via node). `variant="reference"` → `JsonViewer.tsx:63 variantClasses = 'border-dashed border-line-strong shadow-none'` (diagnostic tier, no shadow). Title + collapsedLabel visible.
  - DeploymentDetail `:7` import + `:281` `<JsonViewer data={d} title="Raw payload" defaultCollapsed variant="reference" collapsedLabel="Diagnostics — full deployment JSON for debugging" />`
  - TrainingDetail `:8` import + `:518` `<JsonViewer data={detailsPayload} title="Raw" defaultCollapsed variant="reference" collapsedLabel="Full job payload — progress/status JSON-lines from NodeAgent when present" />` — `detailsPayload = { job, ...progress, ...status}` consolidates prior 3 raw JSON blocks into 1 JsonViewer (commit message notes training previously 3 nude JSON sites, now 1).
  - `grep defaultCollapsed`  —  all three detail pages pass implicit true (shorthand) == default true; JsonViewer source confirms default true. No `<pre className="bg-zinc-900">` in any of the 3 files (grep `zinc-900` on those 4 files exits 1 = zero hits). JsonViewer itself `:152-168` renders `<pre className="overflow-auto bg-surface-sunken ... text-ink">` not dark; checks `oklch` 0, `zinc-` 0, `bg-zinc-900` false, `variant` handling correct. Prior dark `bg-[oklch]` / `bg-zinc-900` bare `<pre>` removed. Copy+search retained via JsonViewer internal copy button + search input (verified `JsonViewer.tsx:95-130`). **PASS**

- **[4] 表格 scope/caption — PASS**
  - ModelDetail `:448-459` `<table>` `<caption className="sr-only">Model versions</caption>` + `<thead>` `scope="col"` x7 (`#`, Tag, State, Detection, Lineage, Created, Action) + `scope` count via node = 7 col headers, body rows are data cells (no row headers needed for this shape, prior already had scope col and retained).
  - DeploymentDetail `:112-159` `<caption className="sr-only">Deployment configuration</caption>` + `<th scope="col">Field/Value` x2 + 7× `<th scope="row">modelId/versionId/gpuType/tensor/idleTimeout/endpointUrl/createdAt` = total `grep scope=` 9 (2 col + 7 row).
  - TrainingDetail `:268-272` Meta table `<caption className="sr-only">Training job meta</caption>` + `scope="col"` x2 + 8× `scope="row"` (baseModelId, baseVersionId, datasetId, method, gpuType, sourceJobId, outputVersionId, resumeCount, created/updated, error) + `:383-393` Hyperparameters table `<caption className="sr-only">Hyperparameters</caption>` + `scope="col"` x2 (Key/Value) + per-row `scope="row"` for each hyper key = total `grep scope=` 15 across both tables. Before commit, `git show 18ebddd:TrainingDetail.tsx` had no caption/scope (checked diff adds them). All tables now have sr-only caption + proper scope. **PASS**

- **[5] 保留文字化状态机 + aria-current="step" — PASS (no regression)**
  - DeploymentDetail `:24-26` constants `MAIN_FLOW=['creating','provisioning','loading','ready']`, `IDLE_BRANCH=['idle','scaling_down','scaled_to_zero']` + `:219-274` two Cards: `Progress` textual stepper — Main flow badges map `MAIN_FLOW.map` with `<Badge aria-current={d.state===s?'step':undefined} className={d.state===s?'bg-clay text-white ...':''}>` + `cold_starting` + `failed` badges, Auto-scaling section `IDLE_BRANCH.map` same pattern. `grep aria-current.*step` = 4 in DeploymentDetail (MAIN_FLOW 4 states collapsed to map + cold_starting + failed + IDLE_BRANCH). Descriptions retained: `Status updates automatically while deploying`, `Auto-scales to zero ...`.
  - TrainingDetail `:15-26` `FLOW=['queued','provisioning','initializing','running','checkpointing','finalizing','completed']` + `:439-514` Stage Card `FLOW.map` with `aria-current={isCurrent?'step':undefined}` + `failed`/`cancelling`/`cancelled` badges similarly. `grep aria-current.*step` = 4 entries (map produces dynamic but static count 4 lines with template). Textual description retained: `queued → provisioning → ... → completed` plus `failed / cancelling → cancelled` plus `Badges show progression; failed is terminal`.
  - Commit diff shows no removal of state machine — only token migration (oklch→clay/sage, border-line). Values `d.state === s` / `job.state === s` unchanged. **PASS**

- **[6] 确定性日期 (formatDateTime UTC) — PASS**
  - All three pages now `import { formatDateTime } from '@/lib/unwrap'` (`ModelDetail:14`, `Deployment:8`, `Training:9`). Usages: `ModelDetail:318 formatDateTime(model?.createdAt)`, `:474 formatDateTime(v.createdAt)`; `Deployment:159 formatDateTime(d.createdAt)`; `Training:364 span title={String(job.createdAt)}>{formatDateTime(job.createdAt)}</span>` + `:366 updatedAt` — 6 call sites.
  - Removed per-page `formatDate` / `formatUtc` that used `toLocaleString('en-CA')` / `toLocaleString('en-US',{timeZone:'UTC'})` (diff deletes `function formatDate(iso)` in ModelDetail and `function formatUtc(v)` in TrainingDetail). `grep toLocaleString` on those 3 files now 0 (verified `grep -rn toLocaleString src/pages/ModelDetail.tsx ...` zero; overall codebase toLocaleString remains only in Billing/Dashboard/Datasets where numeric formatting, not dates).
  - `src/lib/unwrap.ts:41-46` `formatDateTime = d.toISOString().slice(0,19).replace('T',' ')+' UTC'` — pure UTC via `toISOString`, deterministic, returns `—` for empty, raw string for invalid. Node test: `2026-01-02T03:04:05Z → "2026-01-02 03:04:05 UTC"` invariant, `isNaN` fallback correct. Title attribute retains raw ISO for tooltip. **PASS**

- **[7] 卡片权重按06三级体系 — PASS**
  - `src/components/ui/card.tsx` unchanged vs 18ebddd (diff empty aside from CRLF) already implements 06 tiers: `variantClasses = { primary:'bg-surface border border-line shadow-paper-lg', result:'bg-surface border border-line shadow-paper', reference:'bg-surface border border-dashed border-line-strong shadow-none' }` with `rounded-card`.
  - ModelDetail variants via `grep <Card variant`: `result` (Model meta), `primary` (Create Version — 主操作卡, `shadow-paper-lg`), `result` (Versions — 结果卡), JsonViewer `reference` (diagnostics — 诊断卡, dashed). Order matches spec: primary vs result vs reference correctly tiered.
  - DeploymentDetail: `result` (Details — 结果卡), `result` (Progress — 结果卡), JsonViewer `reference` (diagnostics). No primary needed (no creation action on this page) — aligns with 06 (primary only where main action exists, elsewhere result/reference).
  - TrainingDetail: `reference` (No org selected — 参考卡 empty state), `result` (Meta), `result` (Stage), JsonViewer `reference` (Raw). All cards now `variant=` explicit, no hardcoded `rounded-2xl border border-[oklch(0.92...` (diff shows removal of those). Visual hierarchy `shadow-paper-lg` > `shadow-paper` > `shadow-none` preserved per 06. **PASS**

- **[8] 守卫四类计数只减不增 + build/typecheck — PASS**
  - Baseline `.token-baseline.json` (unchanged from 06 checkpoint) = `{"bareRounded":104,"oklch":1018,"tailwind":282,"jsonStringify":38}`.
  - Live `pnpm check:tokens` (run 2026-08-29): `[check:tokens] current counts: bareRounded 27, oklch 283, tailwind 187, jsonStringify 30` → deltas `-77 / -735 / -95 / -8` all decreases, `baseline counts: 104/1018/282/38`, `PASS — no category increased over baseline` exit 0. Commit message tokens `1018→283,104→27,282→187,38→30` matches live counts (verified `node scripts/check-tokens.mjs`).
  - Remaining bareRounded 27 audited via node: 4 in detail pages (breadcrumb `rounded px-1` Links `Model:254, Deploy:70, Training:84,225`) + 2 in JsonViewer (`118,152 rounded p-0.5` IconButton clear) — all are minimal `rounded` uses counted but not new increases; overall still -77. No file among the 5 changed introduces `oklch(` (grep 0), no `zinc-` tailwind colors (grep 0), `jsonStringify` in detail pages only appears in API request bodies `JSON.stringify({ sha256...})` (not JSX raw render) + one `JSON.stringify(v)` inside table cell (stringified hyper value, not direct JSX `pre` raw dump) — not counted as nude JSON panel because `PATTERNS.jsonStringify` is generic but total 30 < 38 baseline, so only decreases. JsonViewer internal `JSON.stringify(data,null,2)` is expected and counted once but overall decrease.
  - `grep zinc-900` on changed files (`ModelDetail/DeploymentDetail/TrainingDetail/JsonViewer/card.tsx`) returns exit 1 = zero hits (detail pages no dark blocks). Full codebase still has `zinc-900` in Landing/Playground/Quantization/ApiKeys/badge default — not in scope for this ticket, and tailwind count overall still decreased.
  - `pnpm typecheck` (`tsc --noEmit`) exit 0, no errors.
  - `pnpm build` (prebuild runs `check:tokens` then `tsc --noEmit && vite build`) — vite build succeeded: `✓ 1922 modules transformed`, `dist/... ModelDetail-DInMCHBE.js 18.51 kB`, `DeploymentDetail-dGp_mfee.js 10.98 kB`, `TrainingDetail-gqQCayNP.js 18.14 kB`, `✓ built in 5.24s`. Prebuild passed because check:tokens PASS; build artifacts generated.
  - `src/components/JsonViewer.tsx` migrated to semantic tokens (`border-line`, `bg-surface`, `bg-surface-sunken`, `text-ink`, `ring-clay`) — diff confirms removal of `border-[oklch...]` etc. **PASS**

**Verdict: accept** — 8/8 checkboxes verified evidence-first with live command proofs. No dark `bg-zinc-900` in detail pages, breadcrumb hierarchy with Links + ChevronRight + aria-current="page", 40px back link with ChevronLeft, JsonViewer defaultCollapsed variant reference, table caption sr-only + scope col/row, state machine badges retain aria-current="step", dates via UTC formatDateTime, card variants per 06 tiers, token counts monotonically decreasing (27/283/187/30 vs 104/1018/282/38), typecheck+build green.

Commit to merge: `3a074c5 feat(detail): breadcrumb hierarchy, 40px icon back, JsonViewer diagnostics, table semantics, deterministic dates` (verify via `git show 3a074c5 --stat` 5 files).
