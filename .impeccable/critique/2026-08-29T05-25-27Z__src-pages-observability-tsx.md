---
timestamp: 2026-08-29T05-25-27Z
slug: src-pages-observability-tsx
---
# Critique: Observability (`src/pages/Observability.tsx`)

Method: dual-agent (A: WeakGull · B: ModerateMockingbird)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | No state-rich view — usage/deployment/training dump raw JSON behind `<details>`; loading is muted `Loading…` text, no skeleton, no badge for `ready/running/failed`. `advancedAccess.granted` leaks as a mono footnote. |
| 2 | Match System / Real World | 2 | Mirrors API verbatim (`GET /observability/usage`, `deploymentId`, `jobId`) instead of operator tasks (“which deployment is unhealthy?”). Bilingual heading works; body copy does not translate domain to action. |
| 3 | User Control and Freedom | 1 | No URL sync, no undo/cancel, no copy-ID, no Clear. Refresh loses `deploymentId`/`jobId`. Three identical `Fetch` labels — no `aria-label`, screen-reader indistinguishable. |
| 4 | Consistency and Standards | 2 | Tokens (paper/clay/ink) are consistent, but component vocabulary drifts: `Usage` gets a summary bar + `Raw JSON` details, `Deployment`/`Training` get only `Details` + JSON. `<Label>` misused as card title instead of `CardTitle`. |
| 5 | Error Prevention | 2 | Date range accepts `from > to` with no validation. `deploymentId`/`jobId` `Fetch` is always enabled (even on whitespace). No inline check before query fires. |
| 6 | Recognition Rather Than Recall | 1 | Operators must recall opaque `deploymentId`/`jobId` from memory — no picker, no recent list, no link from `/deployments` or `/training`. Empty state is `Enter deploymentId and click Fetch` with an empty `<p>` where a hint should be. |
| 7 | Flexibility and Efficiency | 1 | No deep link (`?deploymentId=`), no recent searches, no keyboard shortcut, no “copy endpoint” for `gatewayFetch` debugging. Power user repeats paste → Fetch → open Details → scroll JSON. |
| 8 | Aesthetic and Minimalist Design | 3 | Paper/clay/sage system applied cleanly — no cream body, no gradient text, no side-stripe, no identical hero-metric cards. Spacing `space-y-6` + `gap-4 md:grid-cols-3` is calm. Content minimalism fails: JSON dumps are not minimal information design. |
| 9 | Error Recovery | 2 | `isError` renders `bg-red-50 border-red-200` with `error.message` but discards `ErrorEnvelope` `code: message` and offers no Retry. Empty (`isEmptyData`) and error use near-identical dashed/muted styling — not distinct. |
| 10 | Help and Documentation | 1 | No docs, no example IDs, no “where to find this ID”, no usage schema. `CardDescription` is `GET /observability/usage` — an endpoint string, not help. Tenant-isolated claim in subtitle is not explained. |
| **Total** | | **17/40** | **Failing — scaffolding shipped as a page. Largest lever is IA, not polish.** |

## Anti-Patterns Verdict

**Does this look AI-generated? No — but it looks unfinished, which is worse for trust.**

**LLM assessment:** No absolute-ban violations. Body stays `oklch(1 0 0)`, not warm cream/sand. No `border-left` accent, no `background-clip: text`, no glassmorphism, no hero-metric template, no numbered scaffolds, no tiny tracked eyebrow on every section. Typography respects `Source Serif 4` for the H1 + `Public Sans`/`JetBrains Mono` split, `text-wrap: balance` on the H1, `clamp(1.75rem,4vw,2.25rem)` in bounds. The AI-slop risk is the *opposite* — an earnest, token-correct shell with no product thinking inside: three equal cards in a `md:grid-cols-3` that all do “paste ID → Fetch → read JSON.” That is the “identical card grid” tell in behavior, even if the cards are typed differently. Product bans hit harder: inconsistent affordances (three `Fetch` buttons, two empty-state variants), Label-as-heading, and a modal-free page that still feels like a placeholder rather than an instrument.

**Deterministic scan:** `detect.mjs` returned **0 findings for the target** across all modes:
- `src/pages/Observability.tsx` alone: `[]` (exit 0, 3 bytes)
- `src/pages/` directory walk: `[]` (exit 0)
- `src/` project scan: 3 findings — all `design-system-font` in `src/index.css` lines 32/38/39 (`Public Sans`, `Source Serif 4`, `JetBrains Mono`), each a **false positive** (all three families are declared in `DESIGN.md` typography; mismatch is case/fallback-list parsing — e.g. `Jetbrains Mono` vs `JetBrains Mono`). With `--no-design-system`, project scan drops to `[]`, confirming no other rule fired.
- Direct `detectText` engine call on the file text: `[]`.

No regex/content rule (gradient-text, cream-palette, nested-cards, monotonous-spacing, low-contrast, etc.) flagged the target. That is **absence of evidence, not evidence of quality** — the regex engine cannot evaluate rendered layout, overflow, or runtime states without a browser. Where it *could* have flagged (cream body, side-stripe, gradient text, icon-tile stack), the file is clean.

**Visual overlays:** Not available. No dev server on `:5173` (`ECONNREFUSED` on TCP probe), and `file://` is not viable for TSX (unbundled imports: `@/stores/org`, `@tanstack/react-query`, `@/lib/api`). No `detect.js` injection, no console messages, no `[Human]` tab. Report relies on static code + detector CLI only.

## Overall Impression

The page keeps its promise at the heading — `观测 Observability` + “Tenant-isolated observability” — and breaks it at the first interaction. An operator arriving from `Deployments` (“is `proj-abc` healthy?”) or `Training` (“did job 42 progress?”) lands on a form that asks them to *retype the ID they just left* and rewards them with `Data will appear here once available` → `3 records · id, status, … · Data` → `<details>Raw JSON</details>`. This reads as the backend debug console, not the “one path, fully observable” console `PRODUCT.md` promises. The single biggest opportunity is to replace “paste ID → dump JSON” with a task-shaped observability surface that answers questions before it asks for IDs.

What’s calm at the dashboard becomes evasive here. The paper system is doing its job; the IA isn’t.

## What's Working

1. **Paper-instrument shell is correct.** Sticky header, `rounded-2xl` cards with `shadow-[0_4px_16px_oklch(0_0_0/0.04)]`, `border-[oklch(0.92_0.01_75)]`, `bg-[oklch(0.98_0.012_75)]` for muted blocks — all match `DESIGN.md`. No cream body, no clay wash. Contrast holds: `ink oklch(0.21…)` on white passes AA, `ink-muted oklch(0.50…)` is used only for secondary mono, not body. A trustworthy container — worth keeping.

2. **Bilingual heading + scoped subtitle do real wayfinding.** `观测 Observability` with `font-mono text-xs Tenant-isolated observability` and a one-line value prop (“Deployment status, training progress, and usage aggregation — all in one view.”) correctly orients the product register. `text-wrap: balance` on the H1 prevents orphan. Few pages in the repo state their contract this clearly.

3. **State-conditional rendering is honest if plain.** Each query cleanly branches `isLoading → isError (red-50) → isEmptyData (dashed paper-warm) → data (summary bar + Raw JSON)`. No spinner-in-center, no swallowed errors. `isEmptyData`’s single-key unwrap (`{ data: [] }` → empty) shows attention to the org-scoped envelope. The pattern is teachable — it just needs richer data presentation behind it.

## Priority Issues

### [P0] Truncated no-org copy ships to users
**What:** `src/pages/Observability.tsx:152-153` — inside the `!activeOrgId` guard, the helper text ends `Select an org to load tenant observability — every request is scoped by ` with a trailing space and no object. The sentence is unfinished.
**Why it matters:** The only state a fresh user sees on first load (no `ACTIVE_ORG_KEY`) is a broken sentence. It signals the page was not reviewed and erodes the “paper trust” principle. Screen readers will announce a dangling “by.”
**Fix:** Complete the thought and link it to platform semantics: `Select an org to load tenant observability — every request is scoped by ?orgId (cross-org returns 404).` Add a `Button` “Go to org switcher” that focuses the header org `<select>` (or navigates to `/dashboard` where org context is primary). Remove the stray `text-[oklch…]` mono line-height class that exists only to hold the missing words.
**Suggested command:** `/impeccable clarify observability`

### [P0] “Observability” that does not observe — raw JSON dumps instead of an instrument
**What:** All three panels ultimately render `JSON.stringify(data, null, 2)` inside `pre.bg-zinc-900`. `Usage` adds a thin summary bar (`3 records · keys · Data`); `Deployment`/`Training` add only `<details>Details</details>` + JSON. No chart, timeline, state badge, latency/usage table, or error-code breakdown. Compare to `Dashboard` (health badge, counts) or `DeploymentDetail`/`TrainingDetail` (state machines, `stateBadge`) — observability should be denser than those, not thinner.
**Why it matters:** Core `PRODUCT.md` job — “deployment status, training progress, and usage aggregation — all in one view” — is unmet. Engineers mentally parse JSON on every fetch; extraneous cognitive load is maximal. The page fails Nielsen 1, 2, 6, 7, 8, 10 simultaneously.
**Fix (shape before polish):** Reshape the page to answer three questions without paste:
- **Usage:** Date range (already there) → summary KPIs (request count, error rate, `advancedAccess` gate) + a tiny sparkline/table by day (not JSON). Keep Raw JSON as a collapsed secondary `<details>` with a Copy button.
- **Deployment:** Replace free-text `deploymentId` with a searchable recent-deployments picker (last 10 from `GET /deployments?orgId&limit=10`, the same source `Models` uses). Show `stateBadge(status)` + `createdAt` + endpoint inline; JSON moves to details. Auto-fill `deploymentId` from `?deploymentId=` URL param so deep links from `DeploymentDetail` work.
- **Training:** Same picker pattern for jobs. Show progress bar (`oklch(0.62 0.07 145)`) + stage/step if present in payload, not just JSON.
Keep the 3-column grid on desktop, but stack usage full-width on top (it is the only date-scoped panel) and place deployment/training as peer cards below — visual scope then matches data scope (current layout implies dates scope all three).
**Suggested command:** `/impeccable shape observability` → then `/impeccable layout observability`

### [P1] Date scope lies by position
**What:** The `from`/`to` + `Fetch` row uses `flex flex-wrap items-end gap-3` placed above the `grid md:grid-cols-3`. Spatially it reads as a global filter. In code, `range` only feeds `usage` (`queryKey ['observability-usage', activeOrgId, range.from, range.to]`); `deployment` and `training` key on `deploymentId`/`jobId` alone. Changing dates and clicking Fetch does nothing to the right two cards.
**Why it matters:** Violates Nielsen 4 (Consistency) and 1 (Visibility). An operator will set “last 24h,” click Fetch, and assume the deployment status updated — it didn’t. Support tickets will follow.
**Fix:** Co-locate the date controls inside the Usage card header (or as a card toolbar: `CardHeader` → filter row → `CardContent`), and demote them from page-level to card-level. Give the row a `Label` + helper `Date range for usage aggregation` (`font-mono text-[10px] text-[oklch(0.50_0.02_55)]`). Optionally mirror a read-only `range` chip on the other cards only if/when those endpoints accept date filters — not now. If the header row must stay page-level, add an explicit caption above the grid: `Usage is date-scoped · Deployment & Training are ID-scoped`.
**Suggested command:** `/impeccable layout observability`

### [P1] Three identical “Fetch” buttons — inaccessible and undiscoverable
**What:** Buttons at lines `~182`, `~212`, `~252` all render `Fetch` with `size="lg" className="h-9"` and no `aria-label`. Date inputs have `Label htmlFor="obs-from/to"`; `deploymentId`/`jobId` inputs have only `placeholder="deploymentId"` / `"jobId"` — no `<Label>`, no `aria-label`, no `aria-describedby`. Keyboard users hear “Fetch, Fetch, Fetch.”
**Why it matters:** Nielsen 6 + 4; WCAG 2.1 AA failure (2.4.6 Headings and Labels, 4.1.2 Name/Role/Value). The most used control on the page has no accessible name that distinguishes it. Placeholder-as-label also fails when the field has a value.
**Fix:** Add `<Label htmlFor="obs-deploymentId" className="text-xs font-medium">Deployment ID</Label>` + `<Input id="obs-deploymentId" aria-label="Fetch deployment observability" …>` and `<Button aria-label="Fetch deployment observability">Fetch</Button>` (similarly `Training job ID`). For the usage range, `aria-label="Fetch usage for date range"`. Ensure `disabled` when the corresponding input is empty/whitespace (already needed for P1 error prevention). Add `type="button"` explicitly.
**Suggested command:** `/impeccable audit observability` + `/impeccable clarify observability`

### [P2] Inconsistent card vocabulary + ghost markup
**What:** `ObservabilityBlock` (Usage) renders a structured summary bar (`flex flex-wrap rounded-xl border bg-[oklch(0.98_0.012_75)] px-3 py-2 font-mono text-xs`) + `Raw JSON` details. The inline `Deployment` and `Training` cards render a completely different branch: `flex gap-2` input → empty dashed state → `isLoading` text → `isError` red-50 → `isEmptyData` dashed → `<details>Details</details>` + JSON. No summary bar, no record count, no keys. Additionally, `Observability.tsx:218` leaves an empty `<p className="mt-1 font-mono text-xs text-[oklch(0.50_0.02_55)]"></p>` inside Deployment’s empty state — a ghost node with margin.
**Why it matters:** Product register demands one component vocabulary. Two patterns for the same “query a thing and show result” task increase learning cost (extraneous load) and make polish/a11y fixes have to be applied twice. Ghost markup ships extra spacing that will look like a bug on inspection.
**Fix:** Extract the `deployment` and `training` branches into `ObservabilityBlock` (or a shared `QueryCard` that accepts `query`, `input`, `emptyLabel`, `summaryFn`). Reuse the summary bar for all three (compute `summary`/`keys` per query shape). Delete the empty `<p>`. Unify error rendering to use `ApiError` `code: message` (`errorMessage` helper already exists in `Dashboard.tsx` — import it) and add a `Retry` affordance that calls `query.refetch()`.
**Suggested command:** `/impeccable distill observability`

## Persona Red Flags

**Alex — Power Operator (owns 30 deployments, lives in the console, keyboard-first, pastes IDs all day)**
- **Recall burden:** Must retype `deploymentId`/`jobId` with no autocomplete, no recent list, no copy from `DeploymentDetail` deep link. Every check is `open Deployments → copy ID → back → paste → Fetch → open Details → scroll JSON`. Abandons page, uses `curl` instead.
- **No URL shareability:** `deploymentId`/`jobId`/`range` live in component state, not `useSearchParams`. Cannot share `…/observability?deploymentId=abc&from=2026-08-22` in Slack or bookmark a filtered view. Back/forward loses context.
- **Triple-Fetch ambiguity + no disabled state:** All three buttons say `Fetch` and all are enabled on whitespace. Must guess which Fetch they just clicked; keyboard flow is `Tab Tab Tab` with no visible focus distinction beyond the default ring.

**Jordan — First-Timer (first deploy this week, follows happy path, needs teaching)**
- **Empty states teach nothing:** `Enter deploymentId and click Fetch` with no “where to find it” (e.g., “Find it on Deployments → copy ID” with a `Link to="/deployments"`). The empty `<p>` where a hint should be makes the card look broken, not empty.
- **`advancedAccess.granted: true` footnote:** Tiny mono text under Usage with no badge, no tooltip, no link to Billing/quota. First-timer does not know if this is success, warning, or an upsell — will ignore it or open Billing expecting parity that isn’t there.
- **Raw JSON as default success:** First success shows `3 records · id, status, … · Data` + `Raw JSON`. The operator’s mental model is “usage = chart/table,” not “usage = JSON keys + collapsed dump.” No next step is offered (e.g., “View in Billing” or “Filter by deployment”).

**Casey — On-Call at 2 AM (incident, needs a single health answer in <30s)**
- **No at-a-glance status:** No `stateBadge`, no color-coded `ready/failed/running`, no sparkline, no error-rate KPI. Must expand Details and scan mono JSON to answer “is it up?” — peak-end rule fails: the peak is a `pre` block, the end is still a `pre` block.
- **Cold-start / 503 / 429 contract is invisible:** `PRODUCT.md` promises `503 cold_start + Retry-After` and `429` handling visible in the UI. Observability (the page that should surface them) shows only `Failed to load` or JSON — no `Retry-After` countdown, no `COLD_START_HOLD_MS` indicator, no `429` rate-limit hint.
- **Date scope misleads during triage:** Sets “last hour” expecting all panels to narrow to incident window; Deployment/Training stay stale. Wastes minutes during an incident.

## Minor Observations

- **Duplicated date initialization:** `from`/`to` and `range` each call `toDateInput(new Date(...))` independently — two `new Date()` calls with potential 1s drift. Derive `range` from `from`/`to` state (`useState(() => ({ from, to }))`) or share a `defaultRange()` factory. Low risk, just drift + duplication.
- **`size="lg"` + `className="h-9"` fights the variant:** `Button` `lg` is `h-10 px-8`; overriding to `h-9` keeps `px-8` padding, making the three Fetch buttons wider than the compact `h-9` intent. Use `size="default"` (already `h-9 px-4`) without override.
- **`Label` as card title:** `ObservabilityBlock` uses `<Label className="font-serif …">` for `Usage`/`Deployment`/`Training` titles. `Label` is form-associated; this triggers `jsx-a11y/label-has-associated-control` in stricter configs and confuses semantics. Use `CardTitle` (`font-serif text-[1.125rem]`) or `h3` with the same `tracking-tight` token.
- **`pre` has no max-height:** `mt-2 overflow-auto rounded bg-zinc-900 p-3` with a large payload will stretch the grid row indefinitely on mobile. Add `max-h-[50vh]` + `overflow-auto` and a “Copy JSON” button (`navigator.clipboard.writeText`). The JSON is already the fallback; make it usable.
- **`to`/`from` use `toDateInput` but query sends `toISOString()`:** Correct, but the helper truncates to `YYYY-MM-DD`; the query then re-adds `T00:00:00Z` / `T23:59:59.999Z`. Document this in a comment — future editors will wonder why the range isn’t `startDate: range.from` directly.
- **`isEmptyData` overfits the envelope:** Single-key unwrap (`{ data: [] }` → empty) hides API shape mismatches. Prefer explicit per-query empty handling (`Array.isArray(data?.data) ? data.data.length===0 : …`) so failures surface as errors, not “No data yet.”
- **`advancedGrantedValue` is untyped `unknown`:** Double cast via `Record<string, unknown>` with no fallback UI when `usage.data` is an envelope (`{ data: … }`). If backend wraps usage, `advancedAccess` will silently be `undefined` and the footnote will vanish — handle both shapes like `extractModels` does in `Layout.tsx`.

## Questions to Consider

- What if the page had no text inputs at all — only pickers from existing org data — and the URL was the input?
- What single health answer should a 2 AM operator get in the first 5 seconds, before any Fetch?
- Does “one grid of three equal cards” reflect task priority, or should Usage (time-scoped, always available) own the top row and Deployment/Training sit below as secondary lookups?
- Would a `stateBadge(status)` + `Retry` affordance in every error/done state remove the need for most JSON reading?
- How should `advancedAccess.granted` be surfaced — as a badge on Usage, a banner, or not on this page at all (moved to Billing)?
