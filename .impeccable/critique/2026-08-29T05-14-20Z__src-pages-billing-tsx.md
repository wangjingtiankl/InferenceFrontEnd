---
target: billing
total_score: 19
p0_count: 0
p1_count: 2
timestamp: 2026-08-29T05-14-20Z
slug: src-pages-billing-tsx
---
Method: dual-agent (A: AssessmentA-DesignReview-4 · B: AssessmentB-DetectorEvidence-3)

# Critique — src/pages/Billing.tsx (Billing)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | No busy/disabled on Fetch, 3 independent `Loading…` texts (Billing.tsx:112), no last-fetched stamp, range pending vs committed (from/to vs range) has no stale indicator |
| 2 | Match System / Real World | 2 | API param names as labels `modelSizeB`/`datasetRows`/`gpuType` (338-386), `¥` without CNY, `in range` mono tag vague |
| 3 | User Control and Freedom | 2 | No cancel, no reset/clear, no copy on cost/JSON, no Enter-to-fetch, no Undo on date edits |
| 4 | Consistency and Standards | 2 | Loading `text-zinc-500` vs `text-[oklch(0.50)]` drift, error `red-50` vs `zinc-900` JSON block two error languages, `<select>` uses `border-input/ring-ring` while Inputs use oklch border |
| 5 | Error Prevention | 2 | `from > to` not guarded, number inputs allow -NaN (Number(value)), `gpuType` free-text typo possible, estimate fires with NaN |
| 6 | Recognition Rather Than Recall | 2 | Must recall `datasetRows` units, `lora/full` cost implication, `gpuType` catalog strings, no inline help or link to `/gpu` |
| 7 | Flexibility and Efficiency | 1 | No preset ranges (7d/30d), no copy/export CSV, no Estimate presets, no keyboard submit, 6-field retype each time |
| 8 | Aesthetic and Minimalist Design | 3 | Paper/clay/sage tokens correct (paper `1 0 0`, warm `0.98 0.012 75`, clay `0.58 0.14 35` exactly twice), deduction for flat 4-card equal weight + raw JSON dump outweighing rollup |
| 9 | Error Recovery | 2 | Errors show raw `msg` only (114,397) with no Retry button, no field-level error, no 404/422 hint |
| 10 | Help and Documentation | 1 | No tooltips for 6 estimate fields, no link to pricing/catalog, no cost-formula explanation, empty hint leaks param names |
| **Total** | | **19/40** | **Poor — paper system disciplined, money task not yet trustworthy** |

## Anti-Patterns Verdict

**Does this look AI-generated? No — but it betrays one classic AI decomposition cliché.**

**LLM assessment — PASS on 7/8 absolute/product bans, FAIL on one:**

- ✅ Side-stripe `border-l` accent — absent. Cards use full `border border-[oklch(0.92_0.01_75)]` (card.tsx:6).
- ✅ Gradient text `bg-clip:text` — absent. H1 `text-[oklch(0.21_0.015_55)]` solid; emphasis via weight/size only.
- ✅ Glassmorphism — cards are opaque `bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]`; blur only on sticky header `bg-white/90 backdrop-blur` per DESIGN.md.
- ✅ Hero-metric — no 48px hero number. Rollup at Billing.tsx:135 is compact mono `¥cost · tokens · records · in range` at `text-xs`.
- ✅ Eyebrows / numbered scaffolds `01 / 02` — absent. Header is bilingual serif `账单 Billing` (244) with `tracking-[-0.02em] text-balance`.
- ✅ Cream body wash — body `oklch(1 0 0)` pure white (index.css :root), secondary only `oklch(0.98 0.012 75)` at 0.012 chroma.
- ✅ Overflow — H1 `clamp(1.75rem,4vw,2.25rem)` + `max-w-[65ch] text-pretty` wraps safely.
- ❌ **Identical card grids — FAIL (sole AI tell).** `grid gap-4 md:grid-cols-3` (274) renders 3 identical `rounded-2xl border bg-white shadow` cards at equal chrome: Inference / Training / Storage with same `<CardTitle> + <CardDescription> + <UsageBlock>` (275-310). Fourth Estimate card repeats same chrome full-width (313). No primary total, no density differentiation — the product-banned `icon+heading+text tiled` pattern even without icons. Flat equal weight is the tell.

Product register check: Restrained palette respected (One Clay Rule — clay appears exactly on Fetch and Estimate), sage correctly absent (no liveness), serif hierarchy correct, mono for machine correct. Failure is compositional, not token.

**Deterministic scan:**

- CLI `node .claude/skills/impeccable/scripts/detect.mjs --json src/pages/Billing.tsx` → `[]` (exit 0) — **0 findings on Billing surface.**
- CLI on `src/pages` → `[]`; project-wide `.` → 7 warnings, all `design-system-font` false positives on `index.html:10` and `src/index.css:32,38,39` (`Noto Serif SC`, `Public Sans`, `Source Serif 4`, `JetBrains Mono` / `Jetbrains Mono` casing mismatch). These fonts ARE declared in DESIGN.md typography — detector case-sensitivity mismatch. **Flagged as false positives, ignoreValue matches DESIGN.md.**
- No hard anti-patterns, contrast, or layout-structure hits on Billing — detector missed the identical-grid flatness (qualitative composition issue, not rule-based). LLM and detector agree the surface is token-clean.
- Assessment B live-server check: `live-server.mjs --background` binds on :8400 ok, but `vite` preview not running and `puppeteer` not installed → no browser console findings. Fallback signal is CLI-only. This is not a page defect.

**Visual overlays:** No user-visible `[Human]` tab overlay injected in this run — mutation preflight (`document.title` + `<script detect.js>`) blocked by missing dev server/puppeteer. Fallback is deterministic CLI result above (`0 on Billing, 7 false-positive font warnings project-wide`). If you run `pnpm dev` and re-critique, overlay will highlight card-grid uniformity and raw-JSON dominance in place.

## Overall Impression

Gut: **calm paper with nervous money.** Token fidelity is excellent — pure-white body, warm paper blocks at `0.98 0.012 75`, full-border `rounded-2xl` cards, Source Serif 4 display at `tracking -0.02em`, Public Sans body at 65ch, clay exactly twice. But the page reads as `API inspector` not `Billing`: the loudest elements are three equal dashed/white boxes plus two `bg-zinc-900` raw-JSON dumps, the quietest is the `¥` you came for. The biggest opportunity is hierarchy — give money a leading total strip, demote JSON to debug, and humanize the Estimate wall with catalog-linked controls.

Strength is system; weakness is story — the archive is beautiful, the invoice is missing.

## What's Working

1. **Token fidelity — paper/clay restraint holds.** Body `oklch(1 0 0)`, secondary `bg-[oklch(0.98_0.012_75)]`, border `oklch(0.92_0.01_75)` / dashed `0.88` (UsageBlock:135,126), muted `0.50_0.02_55` (270). Cards `rounded-2xl border bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]` (card.tsx:6) with `p-6`/`p-6 pt-0` rhythm. Clay `oklch(0.58_0.14_35)` appears exactly on Fetch (261) and Estimate (391) — One Clay Rule obeyed. No cream wash, no gradient, no glass on cards. Passes the paper test instantly.

2. **Empty states are calm and correct.** Dashed capacity blocks `rounded-xl border border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center text-sm muted` (126,188) reuse `border-strong` to signal absence without alarm. Specific labels `No inference/training/storage usage in range` (286/293/307) teach the date-range model. Best state on the page.

3. **Range commit pattern avoids thrash.** Pending `from/to` (210-211) vs committed `range` (213) with explicit `handleFetch` → `setRange({from,to})` (235) prevents refetch on every keystroke. QueryKey includes `range.from/to` (216,227,238) — correct TanStack. Intent is right even if feedback is missing.

## Priority Issues

### [P1] Flat identical 3-card grid + full-width Estimate — no cost hierarchy
- **What:** `grid gap-4 md:grid-cols-3` (274) triples Inference/Training/Storage at identical `rounded-2xl shadow` weight (275-310). No aggregated total ¥; each `<UsageBlock>` shows its own tiny mono rollup `flex flex-wrap gap-2 rounded-xl bg-[0.98] px-3 py-2 font-mono text-xs` (135) with `¥toFixed(2) · tokens · records · in range`, competing visually with a dominating `<details><summary>Raw JSON</summary><pre bg-zinc-900>` (148-153) + duplicate summary fallback (158). Estimate card (313) repeats same chrome full-width below.
- **Why it matters:** Finance operator never finds "what did I spend in this range?" without scanning 3 cards + parsing JSON. Money's peak-anxiety moment has no peak — just three equal boxes. Cognitive load 2/8, visibility 2/10.
- **Fix:** Promote a leading summary strip above the grid: `Total ¥{sumInference+training+storage} in range · Inference ¥ · Training ¥ · Storage ¥ · {from}–{to}` as a `rounded-2xl bg-white border p-4 flex flex-wrap` with `¥` at `text-lg font-mono font-semibold`. Demote 3 breakdown cards to `p-4` density or tabs; keep rollup but enlarge `¥` to `text-sm font-semibold`. Move Raw JSON behind an explicit `Copy JSON / View raw` outline button, not primary content. Add `Updated · {toLocaleString}` timestamp.
- **Suggested command:** `/impeccable layout src/pages/Billing.tsx` (then `/impeccable polish`)

### [P1] Estimate form wall — 6 raw API fields with no grouping or help
- **What:** `grid gap-3 md:grid-cols-3` (338) exposes `modelSizeB` (340) / `datasetRows` (350) / `method` select `lora/full` (369) / `epochs` (361) / `gpuType` free-text `A100-80GB` (381) / `gpuCount` (391) with camelCase labels at `text-xs`, no units, no grouping (model vs data vs compute), no inline help, no link to `/gpu` catalog. All 6 required before any preview — exceeds 4-choice limit.
- **Why it matters:** Platform engineer must recall internal param names + guess `gpuType` strings; typo → raw `Failed` error (397) with no field highlight. First-timer blocked by `B = billions?` and `datasetRows` unit. Help 1/10, Recognition 2/10. Estimate is high-stakes (cost) with no reassurance.
- **Fix:** Group into fieldsets: **Model** [Model size (B params)], **Data** [Dataset rows, Method, Epochs], **Compute** [GPU type, GPU count]. Human labels: `Model size (B)` `Dataset rows` `Fine-tune method` `Epochs` `GPU type` `GPUs`. Replace `gpuType` Input with `<Select>` fed from `GET /gpu/catalog`. Add helper text `LoRA ≈10% cost of full` under method, `B = billions` caption. Add preset chips `7B · 13B` / `10k · 50k rows`. Add microcopy above button: `Estimate — not charged. ±15% typical.`
- **Suggested command:** `/impeccable clarify src/pages/Billing.tsx` + `/impeccable layout src/pages/Billing.tsx`

### [P2] Feedback detached from action — Fetch & Estimate results 400px away
- **What:** Fetch `size="lg" className="h-9"` (261) sits header-anchored `items-end flex-wrap` (248) ~400px above results (274). No `aria-busy`, no disabled `Fetching…` on Fetch while `inference/training/storage.isFetching`, no last-fetched stamp. Loading inside each card is `text-sm text-zinc-500 Loading…` (112) causing layout shift when rollup mounts. Estimate button shows `Estimating…` text swap (406) but no `aria-live`; result `pre bg-zinc-900` (399) appears below fold.
- **Why it matters:** User clicks Fetch and sees nothing move in header — 3 independent spinners flash below. Repeated clicks possible. Money moment feels like a failed fetch when JSON appears after scroll. Visibility 2/10.
- **Fix:** While any `useQuery.isFetching`, disable Fetch, swap to `Fetching…` with `aria-busy=true` + `animate-pulse` skeleton inside each `CardContent` (`h-12 rounded-xl bg-[0.98] animate-pulse`) instead of `text-zinc-500`. Render `Updated · {new Date().toLocaleString()}` under Fetch controls. For Estimate, announce via `role="status" aria-live="polite"` and render human sentence before JSON: `Est. ¥{cost} · 7B · LoRA · 3 epochs on 1×A100 — not charged` in `bg-[0.98] rounded-xl p-3 text-sm`.
- **Suggested command:** `/impeccable harden src/pages/Billing.tsx`

### [P2] Developer artifact as primary content — Raw JSON dominates over human cost
- **What:** `UsageBlock` (133-158) always renders `rollup` (135 tiny xs) then `<details>Raw JSON` (148) `pre overflow-auto bg-zinc-900 p-3 text-xs text-zinc-100` (150) plus fallback `<p font-mono text-xs muted>` (158) duplicating summary. `EstimateBox` (399) renders full `JSON.stringify(result,null,2)` pre as success state, no copy/clear, no truncation. Machine mono dwarfs human `¥`.
- **Why it matters:** Breaks *Paper trust* — archive should be readable, not a debugger. Visual weight teaches "verify via JSON" not "trust the ¥". Aesthetic 3→4 depends on this fix alone. Large usage arrays (>100KB) will freeze render with no cap.
- **Fix:** Style rollup hero: `¥{cost.toFixed(2)}` at `text-sm font-mono font-semibold text-[oklch(0.21)]` + `tokens/records` muted. Collapse JSON by default behind `Variant=outline Copy JSON · View raw` buttons; add `max-h-64` + `Copy` via `navigator.clipboard`. Cap JSON display at 50 rows or `… + N more` truncation. Add `overflow-wrap: anywhere` to pre.
- **Suggested command:** `/impeccable distill src/pages/Billing.tsx`

### [P3] Copy & bilingual inconsistencies erode trust at money moment
- **What:** H1 bilingual `账单 Billing` (244, correct) vs labels `from`/`to` lowercase English (249/259) — language contract broken. Description (270) passive: `Usage is tracked per organization and date range. Each card shows a summary…` CardDescriptions tautologies: `Token and cost usage for inference.` (282) Estimate hint (410) leaks params: `Fill modelSizeB, datasetRows, method… to preview cost.` Empty org state (230) `text-zinc-600/Select org.` — token drift and dead end.
- **Why it matters:** First-timer reads CN heading then English form; finance operator sees `in range` and wonders which range. Generic copy doesn't teach units (CNY ¥). Feels unfinished at the highest-stakes page.
- **Fix:** Labels `From date` / `To date` sentence-case (or `自`/`至` if committing to bilingual) with `tracking-[0.02em]`. Descriptions: `¥ cost and tokens consumed by chat completions in this range.` etc. Add `Currency: CNY (¥)` caption under total strip. Hint: `Pick a model size and training setup to preview cost.` Fix `text-zinc-600` → `text-[oklch(0.50_0.02_55)]`; add `Create org` link when `!activeOrgId`.
- **Suggested command:** `/impeccable clarify src/pages/Billing.tsx`

## Persona Red Flags

**Finance Operator (primary — pays the bill, exports for reimbursement):**
- No aggregated total — must mentally sum 3 cards + parse JSON to know spend. No CSV/Download invoice per card, no `Copy total`. Empty dashed blocks are calm but finance needs numbers, not placeholders.
- Cost shown as `¥12.34` mono xs inside `flex-wrap` chip (136) alongside `tokens`/`records` at equal weight — no hierarchy, no period total, no comparison to last range. `in range` tag is vague — which dates? No echo of `from–to` in rollup.
- No currency/precision help: `toFixed(2)` correct but no `CNY` label; `tokens` vs `records` undefined. No link from CardDescription to pricing docs to verify rate.

**Platform Engineer (primary — estimates training before launching):**
- `gpuType` free-text invites failure; knows `GET /gpu/catalog` exists at `/gpu` but EstimateBox has no link, no validation. Typo `A100-80G` → raw `Failed` banner (397) with no field highlight.
- `method lora/full` bare `<select>` (369) uses `border-input/ring-ring` drift vs oklch Inputs, with no cost implication (`LoRA uses ~1/8 GPUs`). Must recall internals to choose correctly.
- 6-field barrier before any preview prevents rapid what-ifs. Must re-type 6 fields each time, no presets. Estimate takes `modelSizeB` not `modelId` — which model? No picker from `/models`, must recall B from memory.

**First-timer (new org, first bill):**
- Bilingual `账单 Billing` but From/To English lowercase + native date picker with no locale help. Description `Each card shows a summary with detailed data below.` doesn't explain cards are empty until Fetch is pressed — first load shows 3 spinners then `No usage` dashed → feels broken.
- Estimate hint assumes jargon: `Fill modelSizeB…` — doesn't know `B = billions` or `datasetRows` unit. Defaults `7 / 10000` unexplained (why 7B? why 10k?).
- `Select org.` (230) dead-end `text-sm text-zinc-600` with no CTA — first visit has no path to create org or reach Dashboard. Will abandon at step 1.

## Minor Observations

- Fetch Button `size="lg"` overridden by `className="h-9"` (261) — 40px→36px conflict, 1px misalignment vs `h-9` Inputs under `items-end`. Pick one token (`default` + `h-9` or `lg` without override).
- Duplicated `toDateInput(new Date(Date.now()-7*864e5).toISOString())` 3× (210/211/213) — extract `const weekAgo = …`.
- Inputs `w-40` fixed width breaks on <375px viewports; use `min-w-[10rem] flex-1` or `w-full max-w-[10rem]`.
- Estimate `<select>` inconsistency (369): `border-input bg-transparent shadow-sm focus:ring-1 focus:ring-ring` vs Inputs `border-[oklch(0.92)] ring-clay`; unify to UI Select component.
- `formatSummary` (10-22) duplicates rollup field checks — DRY via single `getBillingRollup` derivation.
- `Number(e.target.value)` (351) returns NaN on clear; use `valueAsNumber` or guard with `|| 0`; add `min=0 step=1`. `gpuType` missing `autoComplete="off"`. Form has no `<form onSubmit>` → Enter doesn't fetch.
- `JSON.stringify(data,null,2)` (150/400) has no truncation — large `usage[]` could be >100KB and freeze render; cap at 50 rows or virtualize. Add `Copy` button.
- Labels `from`/`to` and Estimate `modelSizeB` etc. use `text-xs` without DESIGN.md `tracking-[0.02em]` (label token); add for consistency.
- Missing `fieldset/legend` for date range and Estimate groups (a11y); number inputs lack `min/step/aria-describedby`.
- `details/summary` Raw JSON (148) lacks `aria-expanded` announcement; should have `aria-controls` or live region on toggle.

## Questions to Consider

- If money is the one place trust is non-negotiable, why is the most visible artifact on this page a developer `Raw JSON` dump rather than a human sentence `You spent ¥X from Mar 1–7 (CNY)`?
- What would this page feel like if the Estimate free-text `gpuType` were a chip picked from your own GPU Catalog, and the 6-field wall became a one-sentence thought `7B · LoRA · 10k rows · 3 epochs → ¥ ?`?
- If Finance needs to export this range for reimbursement, what's one affordance (Copy total / Download CSV / Open invoice) that would turn `I saw JSON` into `I'm done`?
- With paper trust as the north star, can the three equal `rounded-2xl` cards be staged as totals → breakdown → debug instead of `inference = training = storage` at identical weight?
