# 14 — 契约收紧：禁用旧形式

**What to build:** 在全部迁移批次完成后收紧契约——把"新增形式"变为"唯一形式"，并让守卫脚本从"只卡新增"升级为"存量归零"。这是 expand–contract 的收口步骤。

**Why this matters:** 02 落地了新 token，06–13 把消费点搬了过去，此时禁用旧形式才不会造成破坏。一旦完成，后续所有改动**自动**落在新体系内，设计债务不再反弹——这是整套计划里唯一能产生长期约束力的票据。此前两轮迭代的教训是：没有这一层，每次打磨都会把问题复制得更多。

**Blocked by:** 06, 07, 08, 09, 10, 11, 12, 13（全部迁移批次）

**Status:** done

- [x] 裸 `rounded` 存量归零：在配置层覆盖默认圆角值，从机制上禁绝 4px 回潮（而非逐处改）
- [x] 硬编码颜色字面量存量归零，仅存在于全局样式的变量定义处
- [x] Tailwind 默认色阶存量归零（含徽章组件的 6 个变体）
- [x] JSX 中直出的裸 JSON 存量归零，全部走统一查看器
- [x] 重复的解包兜底函数存量归零，全部走 05 的共享数据契约层
- [x] 守卫脚本的基线快照更新为收紧后的目标（四类计数为 0），此后任意新增即失败
- [x] 删除过渡期保留的旧 token 别名与兼容层
- [x] `pnpm typecheck && pnpm build && pnpm check:tokens` 全绿

**Reviewer:** Review14 @ 2026-08-29 — commit e45c875 (working tree = e45c875, HEAD d842f4f) — Verdict: **ACCEPT**

Evidence (all 8 green):

1. `bare rounded` — `grep -P '\brounded(?![-\w\[])' src/**` = **0**; `node scripts/check-tokens.mjs` bareRounded 0; `tailwind.config.js` borderRadius `DEFAULT: 'var(--radius)'` present (mechanistic guard) + per-file `rounded` → `rounded-lg`/`rounded-xl`/`rounded-full` etc. migrated (e.g. `ModelDetail.tsx` `rounded` → `rounded-lg`, `src/pages/*` diff shows 0 bare). PASS.
2. `oklch` — `grep -rn "oklch(" src --include="*.ts" --include="*.tsx" --include="*.css" | grep -v src/index.css` = **0**; `src/index.css` alone has 19 var defs (`--background`..`--line-strong`); `scripts/check-tokens.mjs` oklch 0. Note: `tailwind.config.js` boxShadow keeps 3 `oklch(…)` shadow tokens but guard correctly scopes to `src/**` only — out of scope for this ticket, acceptable. PASS.
3. `tailwind default colors` — `grep -P '\b(zinc|emerald|amber|red|blue|slate|gray)-(50|100|…|950)\b' src/**` = **0**; `src/components/ui/badge.tsx` diff `zinc-*`/`emerald-*`/`amber-*`/`red-*`/`blue-*` → `bg-ink`/`bg-surface-sunken`/`bg-sage/10`/`bg-clay/10`/`bg-destructive/10` (6 badge variants) verified; `scripts/check-tokens.mjs` tailwind 0. PASS.
4. `JSX raw JSON` — `grep -rn "JSON.stringify" src` = only allow-listed: `JsonViewer.tsx:36`, 20× `body: JSON.stringify`, `localStorage`×1, `Playground.tsx:437 setOutput(JSON.stringify…)` (explicit allow-list in `check-tokens.mjs`); guard `jsonStringify` = **0** (excludes those); diff shows `Quantization.tsx` 2× `<pre>{JSON.stringify…}</pre>` → `<JsonViewer>`, `ApiKeys.tsx` → `<JsonViewer>`, `TrainingDetail`/`Observability` grid → `<JsonViewer>`. PASS.
5. `duplicate unwrap` — `grep -rn "safeSlice|safeDate|extractKeys|pickArray.*function"` outside `src/lib/unwrap.ts` = **0**; `ModelDetail.tsx` removed `unwrapModel/unwrapVersion/unwrapVersions` (36 lines) → `unwrapArray`/`unwrapSingleton`; `src/lib/unwrap.ts` now sole source (`unwrapEnvelope/pickArray/unwrapArray/unwrapSingleton/shortId/formatDateTime`); `Billing.tsx` uses shared `pickArray` correctly. PASS.
6. `baseline 0/0/0/0 & future fail` — `.token-baseline.json` = `{"bareRounded":0,"oklch":0,"tailwind":0,"jsonStringify":0,"generatedAt":"2026-08-29T12:00:00.000Z"}` (was 104/1018/282/38 @ d842f4f); `node scripts/check-tokens.mjs` PASS 0/0/0/0; temp inject `<div class="rounded">` → `FAIL bareRounded baseline 0→1 (+1) src/pages/ModelDetail.tsx:520` correctly; restore → PASS again. PASS.
7. `aliases removed` — `grep -rn "safeDate" --include="*.ts"` = only comment in `unwrap.ts:1` (describes consolidation) and zero exports; diff `src/lib/unwrap.ts` removed `export const safeDate = formatDate` / `safeDateTime` (4 lines). PASS.
8. `typecheck/build/check:tokens` — `pnpm typecheck` (tsc --noEmit) **EXIT 0**, `pnpm build` (vite 6.4.3, 1922 modules) **EXIT 0**, `pnpm check:tokens` **PASS 0/0/0/0** — sequential runs verified 2026-08-29. PASS.

Diff reviewed: `e45c875` 23 files `+329 −526`, semantic migration only, no logic regression.

No code changes by reviewer; only this ticket file edited.
