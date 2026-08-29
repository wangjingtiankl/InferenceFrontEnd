---
target: datasets
total_score: 15
p0_count: 1
p1_count: 2
timestamp: 2026-08-29T03-43-10Z
slug: src-pages-datasets-tsx
---
# Critique: src/pages/Datasets.tsx — Datasets

Method: dual-agent (A: AssessmentA-2 · B: AssessmentB-2)
Target: src/pages/Datasets.tsx
Date: 2026-08-29

## Design Health Score — 15/40 — Needs Significant Work

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 1/4 | Loading is 14px grey “Loading…” string, Create only swaps label, no skeleton or pulse — invisible polling contract |
| 2 | Match System / Real World | 1/4 | Form speaks API fields (Source, Format) not operator task (Where is data? How many rows? What schema?); rowCount/schema hidden behind hardcoded POST |
| 3 | User Control and Freedom | 2/4 | No `<form>`, no Enter submit, no undo/view-dataset after create, clear is silent |
| 4 | Consistency and Standards | 2/4 | Create uses Card rounded-2xl shadow; list cards use ad-hoc rounded border no shadow — two card languages |
| 5 | Error Prevention | 0/4 | Zero inline validation; disabled button with ghost empty span explains nothing; URI not validated |
| 6 | Recognition Rather Than Recall | 2/4 | break-all id/manifestUri not actionable (no copy/link); name truncate vs break-all tension |
| 7 | Flexibility and Efficiency | 1/4 | Single-col gap-3 cards, no table/search/filter/pagination, no “Use in Training” bridge — collapses past ~10 rows |
| 8 | Aesthetic and Minimalist Design | 3/4 | Paper/ink/clay restraint holds, but duplicate timestamp + dead span break economy |
| 9 | Error Recovery | 2/4 | Banners show code:message but no Retry, no field focus, success banner transient with no row highlight |
| 10 | Help and Documentation | 1/4 | Generic English microcopy; no format hint, no schema docs, no manifest example beyond placeholder |
| **Total** | | **15/40** | **Needs Significant Work — thin CRUD below instrument bar** |

## Anti-Patterns Verdict — Does this look AI-generated?

**Answer: At a glance paper-instrument, on inspection template CRUD with slop residue — “human-directed scaffold” (medium confidence).**

**LLM assessment — 6 tells:**

1. **Ghost affordance (high).** `L160 <span class="font-mono text-xs text-zinc-500"></span>` ships empty beside Create — dead code proving a help/cost preview was intended and abandoned.
2. **Duplicate timestamp (high).** `L200` already renders `safeDate(createdAt) · rowCount`; `L203` repeats raw `String(dr.createdAt)` in zinc-400 mono — copy-paste without design pass.
3. **Hardcoded payload lie (high).** Form collects Name/Source/Format but POST fabricates `schema: {input:'text',output:'text'}` + `rowCount:100` + `s3://manual/${name}/manifest.json` fallback `L84-86` — operator cannot audit what training will consume.
4. **Defensive API hedging (medium).** `L11-18` 6-union `DatasetsListResponse` + `L36-56` nested `extractDatasets` drills 3 levels deep — LLM contract anxiety vs trusting `api.ts:99 Dataset`.
5. **Generic gerund microcopy (medium).** `L104 “Create a new dataset for training.”` + placeholder `my-dataset` — could be any resource; no manifest/rowCount provenance hint.
6. **String-literal async state (medium).** `L171 “Loading…”` 14px grey div — no skeleton, no aria-live, vs every other lifecycle's typographic stateBadge (validating→available, provisioning→ready).

**Deterministic scan:**

- **Target file:** `F:/InferenceFrontEnd/src/pages/Datasets.tsx` — 0 findings (clean). Exit 0. Detector is blind to semantic slop (ghost spans, duplicated dates, hardcoded rowCount, break-all spray) — it checks structural tokens (contrast borders, typography, color bans, glassmorphism), not product intent.
- **Broader `src`:** 5 findings, none on Datasets: 3× `design-system-font` warnings at `src/index.css:32/38/39` (Public Sans, Source Serif 4, JetBrains Mono) — **false positives** (fonts ARE DESIGN.md §3 but parser expects explicit ramp entry); 2× `design-system-font-size` advisory at `Login.tsx:164` / `Register.tsx:176` (`10px` mono caps) — true but low-impact, intentional micro-label.
- **Agreement:** LLM + detector agree on “no banned patterns” (no cream body, no side-stripe border-left, no gradient text, no glass card) — restraint holds.
- **Miss by detector:** All 6 LLM tells above were invisible to token scan — confirms need for human review on thin CRUDs.

**Visual overlays — degraded but informative:**

Browser automation ran: dev server not running → started Vite `:5173` + live-server `:8400/detect.js` verified (220kB). Injection succeeded (`impeccableDetect`, `impeccableScanAsync` present). **But** `/datasets` is `<Protected>` — `useAuth().user` refresh to `/auth/me` fails without backend, redirects to `/login`. Overlays in [Human] tab show **Login page**, not Datasets: 6 overlays/2 banners (flat type hierarchy 12/13/14/16/18 ×1.5 + nested cards + spurious low-contrast white-on-white on IA mark). `impeccableScanAsync` on `body` returned 3 groups matching banners. Datasets empty/populated states **were not visually verified** — no mock auth path. Console capture fallback via `window.impeccableScanAsync` (MCP console not connected). Live servers stopped after.

> No reliable Datasets visual overlay; login findings are proxies. Manual visual QA of `Datasets empty (0 rows)` and `Datasets populated` still needed with mocked `useOrg` + `useAuth`.

## Overall Impression

A literate header and a lovely empty state trapped above a mistrustful form and a noisy list. The paper instrument promise (“numbers and states are true”) is strongest at `L180` warm dashed empty block, weakest at the list cards where a break-all id, a formatted date, and a second raw date compete for the same mono line. The page reads as the thinnest surface in the console — not because density is wrong, but because the creation contract is dishonest (hardcoded 100 rows) and the inventory has no instrument behavior (skeleton, copy, table, validation). Biggest opportunity: make creation honest and make the list scannable without reading shattered URLs — then the paper trust the header promises will survive the scroll.

## What's Working

1. **Bilingual inventory header that earns its scan — `L124-129`.** `font-serif text-2xl tracking-tight text-[oklch(0.21_0.015_55)] “数据集 Datasets”` + outline mono count Badge gives immediate cardinality without hero-metric slop. Correct Display hierarchy (§3) and One Clay restraint.

2. **Empty state as paper instrument, not illustration — `L180-188`.** `rounded-xl border-dashed border-[oklch(0.88_0.01_75)] bg-[oklch(0.98_0.012_75)] p-6 text-center` + clay CTA that `scrollIntoView` + `focus()` on `ds-name`. Correct capacity block tokens (§5 Cards), Flat-By-Default, and the only functional micro-interaction on the page.

3. **Token-consistent Create affordance — `L133-147`.** `Card rounded-2xl shadow-[0_4px_16px_oklch(0_0_0/0.04)]` + primary `Button bg-[oklch(0.58_0.14_35)] shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]` + `Input border-[oklch(0.92_0.01_75)] focus:ring-[oklch(0.58_0.14_35)]` directly implements DESIGN.md §5 Button/Card/Input.

## Priority Issues

### [P0] Disabled Create explains nothing — error prevention fails + a11y block
**What:** Primary clay button disables via `!name.trim()||!source.trim() L151` with zero helper; adjacent ghost `<span L160>` proves a message was planned and omitted. Inputs have no `required`, `aria-invalid`, `aria-describedby`, pattern, or URI validation.
**Why it matters:** First-time Creator's first success is blocked by inert clay with no “why” — Nielsen 5/9 failure, WCAG §Accessibility violation (focus + color-only), learned helplessness.
**Fix:** Keep button enabled; add `<form onSubmit>` so Enter submits. Mark `Name*` / `Source*` with `required` + `aria-invalid` + `aria-describedby`. Show inline field message (“Name required” / “Source must start with s3://” ) under each Input, helper text under Source (`s3://bucket/.../manifest.json — JSONL with input/output fields`). Reserve `err` banner `L164` for server `ApiError code:message` only. Remove ghost span.
**Suggested command:** `/impeccable harden datasets --scope create-validation`

### [P1] Duplicate timestamp + break-all spray breaks archival trust
**What:** Card meta `L200` = `manifestUri · safeDate(createdAt) · rowCount`; `L203` repeats raw `String(dr.createdAt)` in zinc-400. All machine strings `L184 id`, `L200 manifestUri` use `break-all` which shatters hashes mid-character; name uses `truncate` — tension hides vs shatters.
**Why it matters:** Instrument console's paper trust = “numbers are true”. Duplication signals inattention; break-all makes copy/compare impossible. Mono means machine (§3) but machine text is hardest to read.
**Fix:** Delete `L203` raw date div. Keep single formatted date. Change id/manifestUri to `break-words` + `overflow-wrap:anywhere`, add `Copy` button (clipboard) for each, `title` on truncated name, middle-ellipsis for long manifest (desktop) with full on hover. One date style only.
**Suggested command:** `/impeccable polish datasets --target card-typography`

### [P1] “Loading…” string betrays instrument density — no skeleton, no count preservation
**What:** `L171 <div class="text-sm text-zinc-500">Loading…</div>` vs correct paper-warm skeletons elsewhere (Dashboard counts, DeploymentDetail stages). Success `L165` transient emerald banner with no row highlight or `aria-live`.
**Why it matters:** Org switch feels like hang, not polling contract (PRODUCT.md “Practice what we deploy”). No skeleton = layout shift; no live region = screen reader misses inventory update.
**Fix:** Replace branch with 3 skeleton cards matching list shape (`rounded border bg-white p-4` + pulse on name/id/manifest lines), pulse count Badge. Add `aria-live="polite"` + `aria-busy` on list region. Keep `placeholderData` to retain previous count during refetch if query supports it.
**Suggested command:** `/impeccable polish datasets --target loading-skeleton`

### [P2] Hardcoded rowCount 100 and hidden schema misrepresent dataset — training integrity risk
**What:** POST `L84-86` fixes `schema:{fields:{input:'text',output:'text'}}, rowCount:100, manifestUri fallback s3://manual/...` — none shown in form, yet `Dataset` type `api.ts:99-107` requires them and Training consumes rowCount for cost/plan.
**Why it matters:** Governance lie: Data Owner cannot audit before training; costPreview/GPU planner consumes false cardinality. Violates “Show state, not chrome”.
**Fix:** Expose — optional number `Row count` input (empty = server counts manifest), read-only `Schema preview` collapsed JSON (`{input:text, output:text}`) with “default” tag if untouched, and visible helper under form: `schema: {input:text, output:text} · rowCount: 100 (default)`. Remove silent `s3://manual/...` fallback or surface as italic helper, not hidden coercion. If manifest fetchable, attempt rowCount preview.
**Suggested command:** `/impeccable shape datasets --add payload-transparency`

### [P3] List density unscalable — gap-3 cards with no table, search, or use-in-training bridge
**What:** `L191 grid gap-3` single-column white `rounded border p-4 hover:bg-[paper-warm]` cards; no filter/sort/pagination despite unbounded `DatasetsListResponse`; format `Badge outline mono L198` not mapped via `stateBadge` (no dataset lifecycle).
**Why it matters:** Past ~12 items, scan collapses; no progressive density (§4). No bridge to `PRODUCT.md` one-path (“then use it in Training”) except empty-state hint `L188` — disappears once list populates.
**Fix:** Threshold: 0-12 keep cards; >12 auto-switch to table (`Name | Format | Rows | Created | Manifest (copy) | Action`). Add format filter chips + name search, `Created` sorted desc, row `Use in Training → /training?datasetId=` link. Consider `stateBadge`-style lifecycle if backend adds validating/available.
**Suggested command:** `/impeccable layout datasets --density table-threshold`

## Persona Red Flags

**First-time Dataset Creator — High risk**
- Source mono `text-xs L143` placeholder `s3://bucket/.../manifest.json` assumes S3 literacy, no picker/validation — pastes local path → generic `ApiError code:message L164` with no field mapping.
- Disabled Create `L151` gives no inline nudge; empty hint `L188` (“Create one above, then use it in Training”) is only guidance and vanishes after first dataset — after error, no next step.
- Format `Select L155` 4 options `jsonl/csv/parquet/hf_dataset` with no descriptions — creator cannot map their file to required format; schema hidden so training compatibility unknown.

**Data Owner (Governance / Audit) — High risk**
- No `schema` rendered per card — card shows format badge + `manifestUri L200` + `rowCount L201` but never `Dataset.schema.fields`; audit before Training launch impossible.
- `String(dr.id??dr.name) L196` unstable key + `break-all` ids make lineage ambiguous; no link to S3 object, no copy affordance for manifest — copy-error prone.
- Hardcoded `rowCount 100` severs provenance — owner sees rows in list but it was never attested at create time.

**Ops Engineer (Lifecycle Operator) — Medium risk**
- `manifestUri` not validated (no HEAD/presigned check) yet Training depends on it — `404` (cross-org `PRODUCT.md` contract) could surface later in TrainingDetail with no early guard.
- No `stateBadge` lifecycle for datasets vs `badge.tsx stateBadge` 9/10-state for deployments/training — all datasets look identical outline badge, no validating/available/failed.
- List error `L172-178` and create error `L164` show `ApiError` but no `Retry` button (contrast `DeploymentDetail InlineError+Retry` pattern) — mid-incident requires page reload.

## Minor Observations

- `safeSlice L22-24` dead code never called — hints at truncated-id intent abandoned for break-all.
- `safeDate L26-31` uses `toLocaleString` inside mono block — locale-varying, not copy-stable; prefer `yyyy-mm-dd hh:mm`.
- `CardDescription L104` English-only vs bilingual `h1 L124` / empty block `L181` — i18n coverage inconsistent.
- Type bypass: `d as unknown as Record<string,unknown> L194` + `String(dr.xxx)` undermines `Dataset` type; `key String(dr.id??dr.name??'') L196` unstable.
- Invalidation fire-and-forget `void qc.invalidateQueries L94` with immediate re-enable — double-create race if clicked again before refetch.
- No `<form>` semantics `L141/L147` — Enter does not submit; keyboard efficiency loss.
- Hover `transition-colors L197` on ad-hoc cards vs static `Card` shadow — inconsistent with Flat-By-Default (cards should not lift on hover).
- `count Badge L127 variant="outline" font-mono text-xs` diverges from `badge.tsx` `stateBadge` semantic mapping.

## Questions to Consider

- If Datasets is just a manifestUri bookmark with hidden `schema/rowCount`, should it be a standalone page or fold into Training creation as a manifest step (like Model 3-step presigned upload) — eliminating a thin CRUD operators distrust?
- The empty warm dashed block is the only paper-trust moment; what if the whole list were paper-warm with white cards only on selection — paper as signal, not default?
- What is the honest rowCount contract: console source-of-truth (counts manifest server-side) or client guess of 100 — and whose costPreview is then wrong, billing's or the GPU planner's?
