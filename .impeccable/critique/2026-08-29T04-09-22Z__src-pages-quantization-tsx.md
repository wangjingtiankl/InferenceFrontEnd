---
target: quantization
total_score: 21
p0_count: 0
p1_count: 2
timestamp: 2026-08-29T04-09-22Z
slug: src-pages-quantization-tsx
---
# Critique: Quantization — F:/InferenceFrontEnd/src/pages/Quantization.tsx

Method: dual-agent (A: AssessmentA-4 · B: AssessmentB-4)

## Design Health Score — 21/40 · Needs Work

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | Pending only as label swap (Loading…/Quantizing…); models/versions loading hidden inside closed <select> |
| 2 | Match System / Real World | 3 | Header correctly separates bake→derived vs realtime; jargon (awq/gptq both "GPU bake", bits savings without baseline) weakens mapping |
| 3 | User Control and Freedom | 1 | No cancel/undo for billable derived-version mutation; stale opts/derived persist after model change |
| 4 | Consistency and Standards | 2 | Duplicated htmlFor-less Labels, w-32 vs w-36 selects, bg 0.98/60 vs white false hierarchy, sm vs default button |
| 5 | Error Prevention | 2 | Free-text versionId bypasses available-filter; validates server-side only after Fetch; no confirm before irreversible quantize |
| 6 | Recognition Rather Than Recall | 1 | awq vs gptq diff, H100/A100 gate, VRAM tradeoffs all in 10px muted helpers; VRAM evidence appears only after explicit Fetch |
| 7 | Flexibility and Efficiency | 2 | 5-step expert path (model→version→Fetch→method→action); no auto-fetch, no deep-link, no bulk/bits compare |
| 8 | Aesthetic and Minimalist Design | 3 | Paper/clay/sage holds; Options card overloaded (JSON dump + 2× VRAM grids + org hash in one space-y-4) |
| 9 | Error Recovery | 2 | code: message shown but never explains why; success dead-ends at View model vs Deploy derived |
| 10 | Help and Documentation | 2 | Derived vs runtime well explained; zero help for method tradeoffs, VRAM basis, pricing, or example ULIDs |

Scale: 0 Poor — 16 / 17 Needs Work — 24 / 25 Acceptable — 31 / 32 Strong — 40. A 4 means genuinely excellent.

## Anti-Patterns Verdict — PASS (slop), CLEAN (detector)

**LLM assessment:** PASS with high confidence. No absolute-ban hits. Zero side-stripe border-l/r accents (all cards use full oklch(0.92 0.01 75) hairline rounded-2xl), no background-clip:text gradient (h1 solid oklch(0.21 0.015 55)), no glassmorphism (opaque white + 0 4px 16px oklch(0 0 0/0.04)), no hero-metric (VRAM as mono xs chips), no identical card grid — the two md:grid-cols-2 blocks are intentionally differentiated (pre-quantize oklch(0.98 0.012 75)/60 + clay primary vs Select white + outline), no eyebrow-per-section, no 01/02 scaffold, no overflow (text-balance on h1, break-all on hashes, overflow-auto on JSON). Product bans also pass: transition-colors only, serif only on h1/CardTitle, clay used exactly once (Pre-quantize primary), sage only as provenance hint.

**Deterministic scan:** `detect.mjs --json F:/InferenceFrontEnd/src/pages/Quantization.tsx` → exit 0, 0 findings. Re-checked with --no-config and --no-design-system: still 0, no impeccable-disable suppressions. Broad scan `src/pages` → 11 advisory findings, all `design-system-font-size` for text-[10px] off-ramp in Datasets(6), Login(1), Register(1), TrainingDetail(3) — none in Quantization.tsx. Zero slop-rule hits (cream-palette, gradient-text, border-accent-on-rounded, ai-color-palette all absent; manual grep confirms only DESIGN.md tokens used).

**Visual overlays:** Not available — correct fallback. Dev server not running (TCP probe 5173/3000/5174/4173 all closed, fetch failed, no vite process), and detector requires puppeteer for URL scans (exit prints "puppeteer is required"). No overlay injection attempted; no console messages captured. Deterministic CLI is authoritative for this run.

## Overall Impression

Visually credible as a paper-instrument operator surface — it looks like the platform it controls. The failure is workflow, not palette. The two-path model (quantize→derived vs select→realtime) is well named and typed, but the UI forces the operator to choose before seeing evidence, hides loading where it can't be seen, and makes the irreversible bake feel as light as the reversible select. Biggest opportunity: flip the order — Fetch first as the evidence gate, surface VRAM/compatibility inline with the chooser, and give the destructive path the friction it deserves.

## What's Working

1. **Two-path IA is legible.** Header at :149-160 names the contract in one breath: `Pre-quantize (awq/gptq/gguf) → lineageType: quantize + parentVersionId → deploy derived id` vs `Select (bitsandbytes_4bit/fp8) → realtime, no derived`. Cards at :268 (Options) and :315 (Quantize) repeat that split with differentiated surfaces (warm-60 vs white) so monochrome coding isn't the only signal.

2. **Paper-instrument discipline.** Body stays oklch(1 0 0), secondary oklch(0.98 0.012 75), action clay oklch(0.58 0.14 35) once, sage only for "via modelId" provenance. Mono for every orgId/versionId/method/bits. Feels archival, not SaaS-cream.

3. **Tolerance for real API variance.** extractModels/extractVersions/unwrapVersion (:18-50) handle three wrapper shapes (bare array, {models}, {data}) without leaking shape-branching into the UI. Cross-org 404 will surface as code: message, not a blank screen.

## Priority Issues

### [P1] Irreversible bake has reversible affordance — no cancel, no confirm, stale residue
**What:** `pre.mutate` (:112) mints a persistent derived version (billable storage + lineage) with the same visual weight as `sel.mutate` except for button variant. No confirmation, no progress (30–120s bake shows only "Quantizing…" on the button), no abort, no undo. Changing modelId clears versionId in state (:206) but leaves opts.data/derived/err rendered until next Fetch.
**Why it matters:** Platform engineers will mis-click awq 4b vs gptq 8b and create orphan derived versions they must manually track. Stale VRAM chips from the previous model read as current.
**Fix:** Promote Pre-quantize to a confirm step: disable-while-pending both cards, show elapsed timer + cancellable polling note, clear opts/derived/err on modelId/versionId change, scroll/focus Result on success, and add derived-row actions: Deploy derived + View versions + Dismiss. Keep Select as lightweight outline; Pre-quantize already is clay primary — add friction (confirm dialog naming derived lineage) rather than more color.
**Suggested command:** `/impeccable harden src/pages/Quantization.tsx`

### [P1] Evidence after choice — operator picks bits before seeing VRAM
**What:** Bits/method selects (:331-342, :377-380) sit above Fetch-gated VRAM chips (:230-252). `bits` default 4 is preselected before any estimatedVramMb exists. VRAM appears as method·bits chips only after explicit Fetch (:204-221).
**Why it matters:** Decision under recall, not recognition. "4 — halves VRAM" means nothing without the denominator (source 16GB? 48GB?). awq vs gptq both labeled "GPU bake" hides the real trade (attention vs weight-only).
**Fix:** Auto-refetch on versionId change (enabled: !!versionId instead of enabled:false + manual Fetch), or keep Fetch but inline the chooser with the evidence: show estimatedVramMb delta (−X MB, −Y%) directly in the <option> labels, disable unsupported combos server-declared in opts, and render a compact comparison row (source vs 4b vs 8b) above the selects. Move method helper text into a tooltip/docs link.
**Suggested command:** `/impeccable layout src/pages/Quantization.tsx`

### [P2] System status is invisible — loading inside a closed select, no live region
**What:** modelsQ/versionsQ pending renders as `<option>Loading…</option>` (:204, :215) — invisible until the user opens the select. Quantize pending is only a button label swap (:372, :394) with no aria-live, no skeleton, no progress bar. opts.isFetching also only swaps Fetch label (:221).
**Why it matters:** On slow orgs the UI looks idle. Screen reader hears nothing. Failed fetches show red-50 but success shows nothing until the user scrolls to the conditional Result card.
**Fix:** Replace option-embedded loading with inline skeletons outside the select (e.g., `animate-pulse h-9 rounded-md border` + "Loading models…"), add `aria-live="polite"` region for opts/pre/sel status, and reuse DeploymentDetail's polling pattern (elapsed + retry affordance) for the bake. Auto-focus Result on derived/err.
**Suggested command:** `/impeccable audit src/pages/Quantization.tsx`

### [P2] Options card is a data dump — JSON + two grids + hash in one space-y-4
**What:** Single CardContent holds: orgId hash line break-all (:238), raw opts JSON pre in zinc-900 (:218), plus two md:grid-cols-2 VRAM grids (:233-252). CardDescription says "estimated memory and available methods" but the card renders everything at equal weight.
**Why it matters:** Operator scanning for "can I fit 4b on A10G?" must parse JSON first. Progressive density principle broken — dashboard calm / detail dense is fine, but this detail is dense without hierarchy.
**Fix:** Collapse raw JSON behind `<details><summary>Raw JSON</summary>` (like DeploymentDetail does), keep the two-column VRAM summary as the primary view, and truncate the orgId line to `${activeOrgId.slice(0,8)}…` with copy-on-click. Reduce CardContent to one focus: evidence, not dump.
**Suggested command:** `/impeccable distill src/pages/Quantization.tsx`

## Persona Red Flags

**Alex (Power User — owns model → deploy loop, lives in org-scoped URLs):** Opens Quantization from a model link — lands with empty modelId/versionId, no ?modelId=&versionId= prefill. Must re-select model, wait for versions, pick available ULID, click Fetch, then choose bits. No Cmd+Enter to quantize, no recent-versions shortcut, no "quantize this version" deep-link from ModelDetail. Will fork a derived version, see no Deploy CTA, and manually navigate to Deployments → guess which id is derived. High abandonment at step 3.

**Jordan (First-Timer — researcher evaluating gguf vs awq for CPU vs A100):** Reads "awq — GPU bake / gptq — GPU bake / gguf — CPU/edge bake" and still can't choose — no tooltip, no docs link, no VRAM comparison until after Fetch. Pastes a versionId from docs, hits Fetch, gets `code: not_found` with no hint ("is it validating? cross-org?"). Selects bitsandbytes_4bit, succeeds, and doesn't realize deployment still uses the source versionId (copy says "same versionId is deployed" but no visual confirmation). Needs inline help, example ULIDs, and an explicit "What to deploy next" line.

**Sam (Keyboard + Low Vision — tab order, focus, contrast):** modelsQ loading state is unreachable via keyboard without opening the native select; no visible focus ring difference between w-32 and w-36 selects. Result card appears conditionally below the fold with no focus management — screen reader never announces "Derived version created — lineage quantize". Monospace hashes are fine, but the 10px muted helpers (:335, :380) are below DS ramp and low contrast on warm 0.98. Prefers-reduced-motion is met (colors only), but announce-ability is not.

## Minor Observations

- Duplicate `<Label>method</Label>` without htmlFor on both quantize sides (:331, :377) — a11y + translation issue.
- Pre-quantize provenance line `via {modelId.slice(0,8)}…` in sage-145 duplicates across both sides (:350, :389) — extract to shared header.
- Fetch is `size="sm" h-8` while Quantize CTAs are `h-9` — inconsistent control height in one flow.
- `parentVersionId = {versionId || 'source'}` template helper duplicates header copy — remove one.
- Empty states use different grammars: "No pre-quantize options for this version" vs "No realtime options" vs "No options returned." — normalize.
- Derived version block repeats model/lineage/parent in mono but not deployment readiness — consider surfacing `lifecycleState` if available on derived.

## Questions to Consider

- What if Fetch disappeared and the VRAM comparison was the chooser — would operators still pick the wrong bits?
- Does the irreversible path deserve a second click while the reversible one stays one click, or should both feel equally light?
- What would a confident "what to deploy next" confirmation look like at the moment the derived id is minted?
