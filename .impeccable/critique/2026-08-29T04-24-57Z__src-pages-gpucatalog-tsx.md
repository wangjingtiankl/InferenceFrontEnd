---
target: gpu
total_score: 18
p0_count: 1
p1_count: 2
timestamp: 2026-08-29T04-24-57Z
slug: src-pages-gpucatalog-tsx
---
Method: dual-agent (A: AssessmentA-DesignReview-2 · B: AssessmentB-DetectorEvidence-2)

# Critique — src/pages/GpuCatalog.tsx

**Target:** `src/pages/GpuCatalog.tsx` (GpuCatalog — GPU Catalog / 算力市场)
**Register:** product · archival instrument (paper / clay oklch(0.58 0.14 35) / sage oklch(0.62 0.07 145))
**Date:** 2026-08-29

---

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | Pool/Queue/Dispatch hidden behind closed `<details>Raw response</details>` — no last-updated, no polling signal |
| 2 | Match System / Real World | 2 | `¥/s (CNY)` shows `¥0.000694` (hourly/3600, 6 decimals, no /s suffix, heuristic `n>=0.1` decides unit) — user thinks in ¥/hour |
| 3 | User Control and Freedom | 2 | No filter/sort/search, no URL state for gpuType, prefills silently then fires double fetch |
| 4 | Consistency and Standards | 3 | Tokens 100% consistent; semantics drift — `Catalog` title duplicates H1, `Warm pool status.` tautology |
| 5 | Error Prevention | 2 | `gpuId()` fallback `"—"` becomes selectable `<option>` + duplicate key; empty shape still queries `/gpu/capacity/—` |
| 6 | Recognition Rather Than Recall | 1 | Must memorize gpuId from table → find in Select — no row click, no highlight, no inline badge |
| 7 | Flexibility and Efficiency | 1 | No copy-id, no price sort, no compare, no keyboard filter, no `Use in deployment` shortcut |
| 8 | Aesthetic and Minimalist Design | 2 | Table is minimal; 5× identical `Card` chrome + 5× Disclosure is *redundant*, not minimal |
| 9 | Error Recovery | 2 | Dashed muted `error.message` only — no `code: message`, no Retry button, no 404 vs network distinction |
| 10 | Help and Documentation | 1 | Descriptions are tautologies: `GPU catalog — pricing per second.` `Warm pool status.` — no units legend, no sizing link |
| **Total** | | **18/40** | **Poor — internal-tool level. Linear/Stripe trust bar ≈ 28-32; product console floor is 24.** |

Scale: 0 catastrophic → 4 excellent. 18/40 = internal debug page shipped as product.

---

## Anti-Patterns Verdict

### Does this look AI-generated?

**LLM assessment: PASS on absolute bans, FAIL on instrument register.**

No classic AI tells. The detector confirms it, but a human director sees the deeper slop:

- ✅ No warm cream body (`oklch(1 0 0)` white, not `0.84–0.97` sand). No `background-clip: text` gradient. No `border-l-4` side-stripe. No glassmorphism (`bg-white` flat cards only; `backdrop-blur` only on sticky header, allowed). No hero-metric (header is `Badge` pill `N types`, not big number + gradient). No tiny uppercase eyebrow per section. No `01 / 02 / 03` numbered scaffold. No identical card grid — it's a vertical stack, not a tiled grid.

- ⚠️ **BORDERLINE IDENTICAL CHROME:** 5× `Card` with identical `CardHeader p-6 Title serif 18px + CardDescription + CardContent + Disclosure/details` is templated repetition. `Dispatch` nests it twice more. Not AI-grid slop, but *instrument-monotony* slop — the same failure through a product lens.

- ❌ **Product bans:** `PARTIAL FAIL — inconsistent vocabulary` — `Catalog` vs `Capacity` vs `Dispatch (Runtimes/Configuration)` vs `Pool (Warm pool status.)` vs `Queue` are three naming registers (user-task / backend-resource / ops-jargon). `Display fonts in labels` PASS — `Label` is `text-xs font-medium tracking-[0.02em] Public Sans`, `th` is `font-mono` correctly per *Mono Means Machine*.

- ❌ **Register failures (the real verdict):**
  - *Paper / One Clay / Sage Confirms* — tokens correct, but **sage never appears**. `Available` column is `text-[oklch(0.50_0.02_55)]` mono — no `stateBadge` success/warning. The one place color should carry meaning is silent.
  - *Show state, not chrome* (PRODUCT.md #2/3) — **FAIL**. Catalog table is state; the other 4 cards **ARE chrome around state**: `Label + <details>Raw response</details>` that dumps `JSON.stringify(data,2)` into `bg-zinc-900`. The console "earns trust by behaving exactly like the platform" — this hides polling / `503 Retry-After` / capacity behind a closed disclosure.

In short: it passes the linter, it fails the brief. This is *developer-placeholder slop* — 4 of 5 cards delegate their value proposition to raw JSON.

### Deterministic scan

**Direct file:** `node detect.mjs --json src/pages/GpuCatalog.tsx` → **exit 0, 0 findings, []**. Clean on every slop/quality regex (side-tab, gradient-text, glassmorphism, hero-metric, identical-card-grid, eyebrow, numbered-scaffold, cream-palette, nested-cards, z-index, spacing, etc.) and on design-system source checks.

**Full src:** `node detect.mjs --json src` → **exit 2, 15 findings** — but **zero are in GpuCatalog.tsx**:

| Antipattern | Count | Files | Severity |
|-------------|-------|-------|----------|
| `design-system-font` — font outside DESIGN.md | 3 | `src/index.css:32,38,39` — `Public Sans`, `Source Serif 4`, `JetBrains Mono` | warning |
| `design-system-font-size` — `text-[10px]` off ramp | 12 | `Datasets.tsx ×6`, `TrainingDetail.tsx ×3`, `Login.tsx ×1`, `Register.tsx ×1` | advisory |

**With `--no-design-system`:** both targets return **exit 0, 0 findings** — proving the 15 are exclusively design-system checks, not slop.

**Agreement / disagreement with LLM:**
- Agree: GpuCatalog is clean on every absolute ban — detector and director both say so.
- Detector missed what LLM catches (correctly — no rule for it): wall-of-cards monotony, pricing ambiguity (`gpuPriceLabel` heuristic), bilingual hierarchy, and the raw-JSON-as-feature instrument failure. These are *product-critique* issues, not regex issues.
- Detector flagged what LLM would waive: see false positives below.

**False positives:**
- **3× `design-system-font` in `index.css` = proven false positive — detector bug.** `DESIGN.md` frontmatter declares all three (`display: "Source Serif 4"`, `body: "Public Sans"`, `mono: "JetBrains Mono"`). `design-system.mjs:parseYamlSubset()` leaves YAML escapes `\"` literal, so `allowedFonts` becomes `\"source serif 4\"` (with backslash+quote) never matching `primaryFont()` extraction (`public sans`). After unescaping, `src/index.css` → 0 findings. GpuCatalog correctly avoids the hit. Ignore via `ignoreValue` or fix upstream parser.
- **12× `text-[10px]` = technically correct per DESIGN.md ramp (allowed: 12/14/18/24px ±0.5px) but false alarm per intent.** All hits are mono pills/badges (`Datasets.tsx` org pills, `Login` chips) — intentional 10px badge size described in `badge.tsx` spec but not in `DESIGN.md` ramp. GpuCatalog correctly uses `text-xs (12px)` + `text-sm` and has 0 hits; add `0.625rem (10px)` to DESIGN.md or waive.

### Visual overlays

**No overlay available — and that's informative.**

Browser visualization requires a live Vite dev server (`vite.config.ts` port `5173`) + `live-server.mjs` injection of `detect.js` with a tab at `http://localhost:5173/gpu`. Preflight `TCP 127.0.0.1:5173` → `ECONNREFUSED` (dev server not running), no `.impeccable/live` session. Skipped concretely: `live-inject.mjs` would have mutated the HTML entry to add `<script src='/live.js'>`, out of scope for isolated B.

**Fallback signal:** For `.tsx` source files, the CLI regex + design-system source scan is the correct fallback — the browser engine (`detectUrl`/Puppeteer on HTML) only augments served HTML. No clipped-overflow, low-contrast computed, or motion findings expected beyond the source scan (all `oklch` tokens are high-contrast; `zinc-900` Disclosure is intentional dark code block). No hidden findings.

---

## Overall Impression

**Gut:** calm tokens, honest states, wrong product. The paper instrument shell is *exactly right* — white cards, hairline `oklch(0.92)` borders, paper-warm `0.98` dashed empties, serif Display `clamp(1.75rem→2.25rem) tracking -0.02` with `text-balance`, mono for machine strings. It feels archival, not SaaS-cream. But the content inside the shell is a debug API explorer: one good table, then four closed JSON boxes.

The **peak** is the Catalog table — 4 columns, `thead bg-[0.98]`, `tbody divide`, mono `12px` ids, `hover:bg-[0.98]/60`, `break-all` for hash-like ids — actually dense where it matters. The **valley** is everything after: `Capacity`'s ghostly `variant=outline text-xs Check capacity` (lowest weight for the primary action on the page) and three cards that each demand "open me to see if I have anything." Peak-end says the memory will be "a table plus a bunch of closed JSON." No next step to Deployment sizing or Playground — the one path is broken.

**Single biggest opportunity:** Make price and liveness *legible* without opening JSON. A typed summary line in each card (`Pool: 12 warm / 48 total · 3× A100-80G idle` / `Queue: depth 4 · p50 12s` / `Runtimes: py3.11 · cuda12.1`) with Disclosure demoted to secondary collapsed debug would turn 5 chrome cards into 2 instrument bands.

---

## What's Working (keep)

1. **Token-perfect paper shell — keep this vocabulary**
   Why: `Card rounded-2xl border-[0.92] bg-white shadow-[0_4px_16px oklch(0 0 0/0.04)]` + `Badge pill outline` + `Select h-9 rounded-md` + `Button outline/ghost` all match `DESIGN.md` verbatim. Body `oklch(1 0 0)` (Paper Rule honored), no beige, no new hues. This is the hardest part — don't touch it, just fill it with better content.

2. **Catalog table is genuinely scannable — the anchor**
   Why: `overflow-x-auto rounded-xl bordered` table, `thead bg-[0.98]` + muted `th font-mono tracking-wide`, `hover` tint, `break-all` on long ids, `count Badge N types` gives immediate scale. It's the one place the page meets "calm but dense where it matters." Build the rest around it.

3. **State coverage is complete and honest — no blank states**
   Why: All 6 queries (`catalog`, `capacity`, `dispatchRuntimes`, `dispatchConfig`, `pool`, `queue`) handle `isLoading / isError / data / empty` explicitly. `暂无算力` and `No pool state.` empties are explicit, not blank. Shape-tolerant helpers `gpuId / gpuMemoryLabel / gpuPriceLabel` handle API variance (`id/type/gpuType/name`, `memoryGB/vramMb`, `pricePerSecondCny/priceCnyPerHour`) without crashing — the defensive code a real console needs.

---

## Priority Issues

### [P0] Raw JSON disclosures ARE the feature — instrument failure

- **What:** 4 cards (`Capacity`, `Dispatch` ×2, `Pool`, `Queue`) render `Label + Disclosure` where `Disclosure = <details><summary>Raw response</summary><pre.bg-zinc-900>JSON.stringify(data,2)</pre></details>`. The typed view *is* the disclosure; primary content is a closed details.
- **Why it matters:** Violates PRODUCT.md #2 "Show state, not chrome" and #3 "One path, fully observable." Users arrive to answer "what can I run, at what price, is it free now" — they get chrome around chrome. Taylor (stakeholder) sees debug UI shipped; Alex sees no typed fields to act on (free/total, runtime compat); Maya must open 4 disclosures and horizontally scroll a `break-all` pre on mobile to find one number.
- **Fix:** Demote JSON, promote typed views. Keep `Disclosure` as secondary `defaultClosed` debug at card bottom.
  - `Pool`: parse `/pool/state` → `Warm 12 / Capacity 48 — 3× A100-80G idle` (inline `Badge` per type + `sage` dot for warm).
  - `Queue`: `Depth 4 — p50 12s — next ETA ~2m` or `Idle`.
  - `Dispatch Runtimes`: pill list `py3.11 | cuda12.1 | torch2.3` (from `dispatchRuntimes` array), with compat hint.
  - `Capacity`: inline `Available 7 / Total 12 — Updated 12s ago` plus auto-refresh affordance, not closed details.
  Code: extract `<RawJson data={...} />` but render `<PoolSummary pool={pool.data}/>` first, details second. Cognitive load: 4 disclosures → 1.
- **Suggested command:** `/impeccable polish src/pages/GpuCatalog.tsx` (typed summaries + demote JSON) or `/impeccable shape` for the Pool/Queue typed contract

### [P1] Wall of 5 equal Cards — no grouping, no hierarchy

- **What:** `space-y-6` vertical stack of 5 equal-weight `rounded-2xl` Cards with identical `CardHeader p-6 Title 18px serif` creates a wall. `Dispatch` even nests 2× identical `Label + Disclosure` with `space-y-4`. No tonal step groups primary vs debug.
- **Why it matters:** Cognitive load fails 6/8 (chunking, hierarchy, working memory, progressive disclosure, decision burden, redundancy). F-pattern broken — 5× same title forces sequential scan. Mobile Maya scrolls 4 viewports of chrome to compare price vs availability. Linear would band primary vs secondary.
- **Fix:** Split into 2 bands:
  - **Band 1 — primary (white):** `Catalog` table + `Capacity` side-by-side on `lg` (`grid lg:grid-cols-[1.7fr_1fr] gap-6`), stacked on mobile, sharing `selected gpuType` state with highlight. Single `Card` or two Cards at same elevation.
  - **Band 2 — diagnostics (paper-warm):** `<section className="rounded-2xl bg-[oklch(0.98_0.012_75)] border border-[oklch(0.92_0.01_75)] p-4">` with `grid lg:grid-cols-3 gap-4` containing `Dispatch | Pool | Queue` as dense `div` (not `Card`) — no `CardHeader`, just `Label + typed summary + collapsed Raw response`. Eliminates 3× `CardHeader` repetition, adds tonal hierarchy, cuts elevation from 5 shadows to 2.
- **Suggested command:** `/impeccable layout src/pages/GpuCatalog.tsx` — group into primary band + muted diagnostics band

### [P1] Catalog ↔ Capacity disconnected — recognition requires recall (H6 = 1)

- **What:** Must memorize `gpuId` from table row then find it in `Select` (`value={gpuType}` derived from tolerant `gpuId()`). No row affordance, no highlight, no inline action. `useState('A100-80GB')` mismatches fallback options `A100-80G` (no B) so `useEffect` prefills `ids[0]` immediately, flipping Select and firing `capacity` fetch twice.
- **Why it matters:** Core `Recognition rather than recall` failure. Alex comparing 3 GPUs must do 3× `Select + Check capacity + open Disclosure` — same slow path for power and novice. Jordan never discovers the link.
- **Fix:**
  1. Rows interactive: `<tr onClick={() => setGpuType(id)} className={cn("hover:bg-[0.98]/60 cursor-pointer", gpuType===id && "bg-[oklch(0.58_0.14_35/0.06)] ring-1 ring-[oklch(0.58_0.14_35/0.2)]")} title="Select for capacity">` + per-row ghost `Check` button `size=sm variant=ghost text-xs`.
  2. Fix initial state: `useState('')` (no hard-code) — effect sets first catalog id without mismatch/double-fetch.
  3. Sync persistence: highlight selected row + `Select` value, add URL param `?gpu=A100-80G` for back/refresh.
  4. `Button variant=outline` → `variant=primary` (clay) for `Check capacity` — the one action on the page should be clay, per *One Clay Rule*.
- **Suggested command:** `/impeccable polish src/pages/GpuCatalog.tsx` — row click + highlight + primary action

### [P2] Pricing is ambiguous and incomparable (H2 = 2)

- **What:** `gpuPriceLabel` heuristic: if `priceCnyPerHour/priceHourly/pricePerHour` present and `n>=0.1` then `n/3600 .toFixed(6)`, else raw. Table header `¥/s (CNY)` but cell `¥0.000694` (no `/s` suffix). 6 decimals noisy; `n=0.08/h` misclassifies as per-second; `memoryGB` fallback misnamed `priceGBFallback`. No hourly equiv, no sort, no copy.
- **Why it matters:** High-stakes moment (cost) with no reassurance. User can't answer "what will 8h cost?" without mental math. Stripe would show `¥2.50/h (¥0.000694/s)` with sort.
- **Fix:** Return `{perSec, perHour}` from helper; render dual line: primary `¥${perSec.toFixed(4)}/s` (3–4 sig figs) + secondary muted `¥${perHour.toFixed(2)}/h · ¥${(perHour*24).toFixed(0)}/day` at `text-[11px] text-[oklch(0.50_0.02_55)]`. Add `/s` suffix always. Make `¥/s` column sortable (click `th`), add copy affordance. Remove heuristic — require contract unit, fallback label `¥${n} (unit unknown)`.
- **Suggested command:** `/impeccable clarify src/pages/GpuCatalog.tsx` — pricing copy + dual units + sort

### [P2] Bilingual + tautological copy undermines trust voice

- **What:** H1 `算力市场 GPU Catalog` duplicates `CardTitle Catalog`; descriptions tautological (`GPU catalog — pricing per second.` `Availability for selected GPU type.` `Runtime configuration` `Warm pool status.` `Queue status.`); empty `暂无算力` Chinese-only while errors are English+monolingual.
- **Why it matters:** Brand is *Precise · Calm · Instrumental* — "labels name the thing, states name the state machine." These labels don't. Bilingual without hierarchy reads as untranslated draft, not archival.
- **Fix:** Single hierarchy:
  - H1: `GPU Catalog` (keep `font-serif clamp` but single language) + sub `算力市场 · 按秒计费` as `text-xs font-sans tracking-[0.02em] text-[oklch(0.50_0.02_55)] mt-1`
  - Descriptions: `Catalog — Available types, per-second billing, capacity in org.` / `Capacity — Live free/total for selected type in this org.` / `Diagnostics — Runtimes, warm pool, queue (raw JSON collapsed below).`
  - Empty: bilingual `No GPUs available · 暂无算力` (not monolingual).
- **Suggested command:** `/impeccable clarify src/pages/GpuCatalog.tsx` — rewrite H1 sub + CardDescriptions + empty states

---

## Persona Red Flags

### Alex — Power user, ML Platform Eng (owns model→deploy path) — HIGH

**Walk:** "Cheapest 80GB with capacity now → deploy it." Scans Catalog price column (6-decimal `¥/s`), remembers `A100-80G`, finds it in Select, clicks outline `Check capacity`, opens closed `Raw response` to parse JSON for `available`.

**Red flags — specific elements:**
- Catalog `<table>` — 4 cols only, price not sortable, no memory filter, no `Use in deployment` action, no copy-id on `td.font-mono`
- `Capacity` `Select w-48` + `Button variant=outline text-xs` — cannot multi-compare; must flip one-by-one; no `free/total` breakdown (pool.data available but ignored), no `Link to /deployments/new?gpu=...`
- `Dispatch Runtimes` raw JSON — Alex needs typed runtime compat (`cuda12.1`, `python3.11`) to choose image, not `JSON.stringify` dump; zero affordances to act
- `queryKey ['dispatch-runtimes']` missing `activeOrgId` — stale across org switch (other queries correctly include it)

**Risk:** Drops to `curl /gpu/catalog | jq` — console not trusted for decision.

### Maya — Mobile, on-call (fixed bottom tab bar, 375px) — HIGH

**Walk:** Phone check during incident — "is A100-80G free?"

**Red flags:**
- Catalog `overflow-x-auto rounded-xl` table at `text-xs font-mono 12px` — thumb horizontal pan on 4 mono cols, no sticky first col, `break-all` fragments ids at zoom
- `Select w-48 fixed + Button flex-wrap gap-2` — on 375px wraps awkwardly, Select stays `192px` not `w-full`
- 5× `Card` stack each with `Disclosure <pre>` — `whitespace-pre-wrap + break-all` creates horizontal scroll trap inside vertical scroll; bottom `fixed` tab bar may overlap `Queue` card without `pb-20` (Layout has no bottom pad on main)
- `Details summary Raw response 12px medium py-2 px-3` — small 32px target, no `focus-visible:ring` custom beyond default

**Risk:** Two-axis scroll + 4 taps to find one number — abandons page.

### Sam — Low-vision / keyboard (≥4.5:1, no color-only) — MEDIUM

**Walk:** Zoom 150%, keyboard Tab through page.

**Red flags:**
- `th px-3 py-2 font-mono text-[oklch(0.50_0.02_55)] on bg-[0.98]` at `12px mono thin` — passes AA (~5.2:1) but is palest allowed + smallest size, hard at zoom; `td.price` same size compounds it
- `Label gpuType text-xs tracking-[0.02em] text-[0.50]` on white — lightest label for required control, no `htmlFor`/`id` association (`Label` is bare `<label>` without `htmlFor` prop wired; `Select` has no `id`)
- `Card` has no `aria-labelledby` linking `CardTitle` → `Card`; `<table>` has no `<caption>` and `th` has no `scope="col"` — screen reader gets headerless grid; `break-all` on `CardDescription` forces mid-word wrap
- `!activeOrgId` early return `<div className="text-sm text-zinc-600">Select org.</div>` — plain div outside `Card`, inconsistent with dashed empty pattern, `text-zinc-600` on white not token (should be `ink-muted`)

**Risk:** Zoom breaks `break-all` prices into unreadable fragments; keyboard reaches 5 closed disclosures with no skip link for diagnostics.

*(Taylor — stakeholder — would also flag "debug UI shipped as product" from the 4× Raw JSON pattern — see P0.)*

---

## Minor Observations

- `Badge variant=secondary` overridden with `border + bg-[0.98] + ink` — works but fights system; use `variant=outline` + custom bg.
- `Label` tracking inconsistent: `gpuType` `tracking-[0.02em]` vs Runtimes `tracking-wide (0.025em)` — pick `0.02` per DESIGN.md.
- `Button variant=outline text-xs` — system sizes are `sm/default/lg`; `text-xs` ad-hoc shrinks hit area. Use `size=sm`.
- `Capacity Select disabled={catalog.isLoading || gpus.length===0}` disables Select but `Check capacity Button` stays enabled — can refetch with empty type.
- `queryKey ['dispatch-runtimes']` + `['dispatch-config']` missing `orgId` — will stale across org switch (pool/queue correctly include it).
- Initial `gpuType 'A100-80GB'` mismatches fallback `A100-80G` (no B) — effect immediately corrects → double fetch; use `useState('')`.
- `CardDescription break-all whitespace-pre-wrap` on short tautologies forces mid-word break on narrow — use `break-words` only.
- `Disclosure pre whitespace-pre-wrap + break-all` wraps mid-token, JSON keys unreadable — use `overflow-auto whitespace-pre` (scroll, don't wrap).
- `if (!activeOrgId) return <div>Select org.</div>` outside `Card` — inconsistent; use dashed `Card` empty pattern.
- Variable `priceGBFallback` misnamed (should be `memoryFallback`) — maintenance confusion.
- `capacitySelectDisabled` vs `catalog.isLoading` naming — suggests capacity loading, actually catalog loading.

---

## Questions to Consider

- If the instrument earns trust "by showing state, not chrome," why does the most stateful page (pricing + live capacity) end with 4 closed JSON boxes — the least paper, most surprising pattern — instead of a typed, scannable state line like deployments do with `stateBadge`?
- What would this page look like if Catalog rows were selectable instruments (clay tint `bg-[0.58_0.14_35/0.06]`, inline availability pill) and Capacity were a live inline probe — would we still need 5 Cards?
- Who is Dispatch Runtimes JSON for? If for Alex to choose an image, why zero affordances (pill list, compat check, link to deploy) — and if for debug, why at equal elevation to Catalog?
- How does a user answer "what will 8 hours cost?" today? Should ¥/s be primary or should ¥/hour (human) lead and ¥/s (machine) be disclosure — which serves the billing mental model?
- If we replaced every `Raw response` default-closed with one summary line (`Pool: 12 warm · Queue: depth 4`), would any user miss the JSON — and wouldn't that prove the JSON was never the product?

---

## Cognitive Load & Emotional Journey — detail

**Cognitive load: 6/8 fails.** Only Focus (no decorative motion) passes. Chunking FAIL (5 equal Cards where 2–3 suffice), Hierarchy FAIL (5× same Title), Working memory FAIL (hold gpuType in head), Progressive disclosure FAIL (inverted — high-value disclosed, low-value is disclosure), Decision burden FAIL (opaque choice set, ghost button), Redundancy FAIL (Label above Disclosure + 4× dashed empties), Language FAIL (zh/en + ¥/s vs ¥ + Available `—`/`Yes`/count).

**Emotional journey:** Entry mild confusion (bilingual H1 without hierarchy) → Peak reassurance at Catalog table (instrument works) → Valley 1 hesitation at Capacity (silent prefill + outline action + no busy state) → Valley 2 deflation at Dispatch/Pool/Queue (closed JSON teaches "content = you open JSON," feels like internal debug accidentally shipped, high-stakes price `¥0.000694` with no hourly equiv leaves cost unsure) → End fatigue (`Queue status` closed with `No queue state.`) — peak-end predicts memory as "a table plus closed JSON," not "I found the cheapest available GPU."

---

## Detector + LLM synthesis

Detector and director **agree** GpuCatalog is clean on every regex anti-pattern — no side-stripe, no gradient, no glass, no hero-metric, no cream, no nested cards, no eyebrow, no numbered scaffold. That's notable: the shell is correct.

Detector **missed** what a director must catch — not because it failed, but because product monotony, pricing ambiguity, and JSON-as-feature aren't regex. That's expected: detector catches *how it looks*, director catches *how it works*.

Detector **flagged** 12× `text-[10px]` and 3× fonts elsewhere — director would waive or fix DESIGN.md (add `10px pill` to ramp, fix YAML escape parser). Neither affects GpuCatalog's 18/40 score.

**No visual overlay** — dev server not running — but source evidence is sufficient; browser-only checks (computed low-contrast, clipped overflow) would be clean given the `oklch` token discipline.
