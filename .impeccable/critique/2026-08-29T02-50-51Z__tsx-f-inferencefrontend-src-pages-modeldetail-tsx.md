---
target: models
total_score: 22
p0_count: 0
p1_count: 3
timestamp: 2026-08-29T02-50-51Z
slug: tsx-f-inferencefrontend-src-pages-modeldetail-tsx
---
Method: dual-agent (A: AssessmentADesignReview-2 · B: AssessmentBDetector-2)

# Critique: Models · ModelDetail (F:/InferenceFrontEnd/src/pages/Models.tsx + ModelDetail.tsx)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Polling+elapsed is strong, but loading is plain text, progress is low-contrast zinc box, duplicate validating banners |
| 2 | Match System / Real World | 3 | Domain terms correct for ML engineer; `manifestUri`/`lineageType` lack inline help |
| 3 | User Control and Freedom | 2 | No cancel/abort for 3-step upload, no undo, Link>Button trap, lookup has no clear |
| 4 | Consistency and Standards | 2 | Validating = info badge but amber banner; `zinc-500` vs `oklch muted` two grays; bilingual header split |
| 5 | Error Prevention | 3 | Name trim+maxLength, disabled states, manifestUri fallback; tag uniqueness not guarded |
| 6 | Recognition Rather Than Recall | 2 | Must recall `versionId` for lookup; `defaultVersionId` in meta not highlighted in table |
| 7 | Flexibility and Efficiency | 1 | No copy-ID, no filter/search, no bulk, no keyboard path; Deploy pill is 24px target |
| 8 | Aesthetic and Minimalist Design | 3 | Paper/clay restrained, but three identical `rounded-2xl` cards + 7-col table + dashed lookup = noise |
| 9 | Error Recovery | 2 | `ApiError code:message` preserved, but `versionsListQ` catch returns `[]` swallowing error; no Retry |
| 10 | Help and Documentation | 1 | No tooltip/caption/help for detection families, manifestUri, or confidence |
| **Total** | | **22/40** | **Acceptable — significant improvements needed before users are happy** |

## Anti-Patterns Verdict

**AI slop? No — but generic product-table fatigue.** The paper instrument holds: true white body, 0.012-chroma warm blocks, clay only on primary, `Source Serif 4` for H1/CardTitle with `tracking -0.02em` + `text-balance`. No absolute bans fire — no side-stripe `border-left`, no `background-clip: text`, no glass, no hero-metric, no numbered scaffolds. Where it drifts toward AI-generic is not palette but decomposition: three identical `rounded-2xl border shadow-[0_4px_16px]` cards stacked vertically with identical weight, plus a 7-column technical table with a second hidden lookup table for the same data. That's the tolerated product cliché (table-as-page) rather than a bespoke instrument.

**Deterministic scan:** `detect.mjs` — **0 findings for the target files** (exit 0). Verified with and without `DESIGN.md`:
- `Models.tsx` — 0
- `ModelDetail.tsx` — 0
- `src/` broader — 5 findings, all outside the target: 3× `design-system-font` in `src/index.css:32,38,39` (`Public Sans`, `Source Serif 4`, `JetBrains Mono`) — **false positive**: all three are declared in `DESIGN.md typography.display/body/mono`; mismatch is detector string-normalization (quoted fallbacks, `Jetbrains` casing). 2× `design-system-font-size` advisory in `Login.tsx:164` / `Register.tsx:176` (`10px` mono pill) — **borderline advisory**, intentional off-ramp for `font-mono text-[10px]` org pill. With `--no-design-system` count drops to 0, proving no regex bans (gradient, glass, stripe, eyebrows) triggered.

**Visual overlays:** No browser injection attempted in this session (no dev server with mutation). No `[Human]` tab overlays. Fallback signal is the CLI scan above plus source review. To enable live overlays re-run with `pnpm dev` and `live` injection.

## Overall Impression

Trustworthy at a distance, tiring up close. The design system is correctly applied — the page *looks* like the archival instrument. The pain is operational: the densest task in the console (upload → validate → deploy) is flattened into three equal cards and a table that tries to show everything (`#`, Tag, State, Detection, Lineage, Created, Action) at once, with a second lookup UI for the same versions. Upload is the high-stakes moment but visually the smallest card; validation reassurance is split across two amber banners; deployment is a 24px pill lost in the last column. Engineers will succeed, but they'll scan and re-scan.

Single biggest opportunity: **give the upload→validation→deployment flow a staged, progressive spine** instead of three equal cards + a flat table.

## What's Working

1. **Paper/clay/sage discipline.** Body stays `oklch(1 0 0)`, secondary blocks `oklch(0.98 0.012 75)`, border `oklch(0.92 0.01 75)`. Clay `0.58 0.14 35` appears only on primary CTAs (`Create`, `Upload`, active nav) with sage `0.62 0.07 145` pulse for liveness — exactly the Restrained strategy PRODUCTS.md demands. No cream body, no flooding.
2. **State as text first.** `Badge` + `stateBadge()` enumerates deployment 9-state + training 10-state + `validating/available` with labels, never color-only. `DetectionCell` pairs `family` + `confidence` badges with `minVramMb`/`warnings`/`runtimes` in mono — machine strings stay mono per `Mono Means Machine` rule.
3. **Polling that tells the truth.** `refetchInterval: 2000` while `validating`, `validatingElapsed` ticker (`Validating · 12s · usually under 30s`), progress steps (`computing sha256… → Preparing → Uploading… → Finalizing…`), and `Ready to deploy →` link map the platform's 3-step presigned + detection contract visibly. `InlineError` with `code: message` is operator-grade.

## Priority Issues

### [P1] Invalid HTML and tiny deploy target — Link wrapping Button
**What:** `Models.tsx:230` and `ModelDetail.tsx:387` render `<Link><Button variant="outline">` which emits `<a><button>`. Same for the `Deploy this version` pill (`<Link class="inline-flex …">`). Deploy pill is `px-2.5 py-1` ≈ 24px tall — below 44×44. No `focus-visible` on the link, keyboard goes to `<a>` but screen reader sees nested controls.
**Why it matters:** Breaks Sam (keyboard/screen reader), fails a11y lint, and Casey can't tap Deploy reliably on mobile. It's also the primary conversion — version → deployment.
**Fix:** Use `Button asChild` or style `Link` as button: `<Link to="…" className="inline-flex h-9 items-center rounded-xl border bg-white px-4 text-sm font-medium … focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)]">View</Link>`. For table action, promote to `h-8` minimum, `min-w-[88px]`, and keep single target. Remove nested `<button>`.
**Suggested command:** `/impeccable audit` (a11y) then `/impeccable polish`

### [P1] Three equal cards + 7-col table + duplicate lookup = high cognitive load
**What:** `ModelDetail.tsx` renders Model meta / Create Version / Versions table at equal `rounded-2xl shadow` weight, then appends `VersionLookup` dashed card that duplicates the table. Version table has 7 columns; `Detection` alone stacks family + architecture + confidence + VRAM + warnings + runtimes. Validating banner appears twice (Create card amber-50 + below-table amber text with same pulse dot).
**Why it matters:** Fails 6/8 cognitive checklist items. Users parse 7 columns + 2 banners + 2 version sources before finding Deploy. Working memory >4 at every decision point. The happy path (upload → validate → deploy) has no spine.
**Fix:** Progressive disclosure: (1) Collapse `VersionLookup` — remove it, add table filter/search + `?tag=` query, keep single source (`GET /models/:id/versions`). (2) Deduplicate banner — single `aria-live="polite"` banner inside Create card only. (3) Prioritize table columns: freeze `# Tag State Action` always visible; collapse `Detection` into one `family · confidence` pill with expandable drawer for warnings/runtimes; hide `Lineage` on `md` breakpoint. (4) Elevate Create card when no versions, de-emphasize meta card (`p-4` + `text-xs`) once validated.
**Suggested command:** `/impeccable layout` then `/impeccable distill`

### [P1] Upload form is inaccessible and under-specified
**What:** `ModelDetail.tsx:280` — three `<Label>Weight file</Label>` without `htmlFor`, file `<Input type="file" className="font-mono text-xs">` renders native button unstyled, no `accept`, no `aria-describedby`. `manifestUri` and `Tag` have placeholders but no helper text; `manifestUri` is actually optional (`|| fallback`) but looks required. No copy affordance for `id`/`defaultVersionId` mono strings. Error block is red-50 but has no Retry.
**Why it matters:** Sam cannot associate label→input; Jordan guesses manifestUri; Alex can't copy IDs to CLI. Busy disables Upload but `aria-busy` missing, screen reader doesn't announce `progress`.
**Fix:** Link labels: `<Label htmlFor="weight-file">Weight file — .bin / .safetensors</Label><Input id="weight-file" type="file" accept=".bin,.safetensors,.json" aria-describedby="weight-help" />` + `<p id="weight-help" className="text-xs text-[oklch(0.50_0.02_55)]">Hashed with WebCrypto · max 10GB</p>`. Add helper under manifestUri: `Optional · defaults to models/{org}/{model}/{ts}/manifest.json`. Make IDs copyable: `<span className="group inline-flex items-center gap-1">…<button aria-label="Copy ID" onClick={copy}>⧉</button></span>`. Wrap `progress/msg/err` in `aria-live="polite"`.
**Suggested command:** `/impeccable clarify` + `/impeccable harden`

### [P2] State color split — validating is `info` but rendered amber
**What:** `stateBadge('validating')` → `info` (blue `bg-blue-100`), but both validating banners use `border-amber-200 bg-amber-50 text-amber-800` + `bg-amber-500` pulse. Same for `DetectionCell` warnings amber-700 vs badge system.
**Why it matters:** Color without label is already risky; two colors for one state teaches the wrong mapping. The paper system says sage confirms, clay invites — amber as a third semantic dilutes it.
**Fix:** Align to system: `validating` → `info` banner `bg-blue-50 border-blue-200 text-blue-800` or keep amber but change `stateBadge` to `warning`. Pick one, apply everywhere, and add icon alongside color (e.g. `◐ Validating`). Reserve amber for real warnings (`dr.warnings`) only.
**Suggested command:** `/impeccable colorize` (audit semantic tokens)

### [P2] Loading & error states are shallow
**What:** `Models.tsx` loading is `py-6 text-center text-sm "Loading…"`; `ModelDetail.tsx` same. No skeleton. `versionsListQ` `catch { return [] }` swallows fetch errors and renders "No versions yet" — masks failure. `create.isError && !err` duplicates the same red block with two conditions. No `Retry` affordance; raw JSON preview uses `bg-zinc-900` but errors use `bg-red-50` — two error languages.
**Why it matters:** Operators polling `validating→available` need skeletons, not text jumps. Silent `[]` on error makes Riley think data is empty, not failed. No retry = dead end.
**Fix:** Replace Loading with `CardContent` skeletons (3 row pulses matching row height). Change `versionsListQ` to throw and render `InlineError` with `Retry` (reusing `ApiError code:message` + `<Button variant="outline" onClick={refetch}>Retry</Button>`). Consolidate create error to single block. Keep error language consistent (inline `code: message` + optional `details > Raw JSON`).
**Suggested command:** `/impeccable harden`

## Persona Red Flags

**Alex (Power User) — will stall, not delight:**
- No `Copy` on `m.id` (`Models.tsx:226 font-mono`) or `defaultVersionId`; Alex copies hashes constantly — now must select tiny mono text.
- Version lookup requires pasting a `versionId` hash manually; no filter/search on the table that already lists them.
- Deploy is a 24px pill in the last column — Alex tabs through 7 columns per row to hit it; no `Enter` to deploy, no `/` search, no keyboard shortcut.
- Upload `manifestUri` placeholder looks required but is optional — Alex must read source to learn the fallback.

**Sam (Accessibility-Dependent) — blocked:**
- `<Label>` without `htmlFor` in Create Version form — `Weight file`/`manifestUri`/`Tag` not programmatically associated.
- `<Link><Button>` nested interactive — focus order broken, screen reader announces "link button View".
- Table missing `<caption>` and `scope="col"` on `<th>`; `DetectionCell` badges have no `aria-label`.
- Polling `Validating · 12s` not in `aria-live`; Sam hears nothing. `file` input has no `accept`/`aria-describedby`.
- Focus ring on `Link` underline is invisible; only `Button` has `focus-visible:ring`.

**Casey (Distracted Mobile) — thumb and interruption fail:**
- All primary actions at top or table far-right: `View`/`Deploy this version` require reaching across 7 columns + horizontal scroll (`overflow-x-auto` table) — not thumb-zone.
- `Create model` form is `sm:flex-row` with `sm:mb-[18px]` magic align — on narrow viewport fields stack but button stays `shrink-0` small tap target.
- Validation polling resets if tab is backgrounded? `refetchInterval` pauses on `visibilitychange` by default in TanStack Query — Casey switching apps may miss `available` without pull-to-refresh. No preserved state indicator.
- Touch targets: Deploy pill ~24px, `Fetch` sm button `h-8`, file input native button ~28px — all under 44×44.

## Minor Observations

- `Models.tsx:150 sm:mb-[18px]` magic number to align button with helper text — brittle; use `items-end` with grid gap instead.
- Models list uses `new Date(m.createdAt).toLocaleString()` without `timeZone`/`locale` — will shift between operator machines; prefer `toLocaleString('en-CA', { dateStyle:'medium', timeStyle:'short' })` or relative `2h ago` + title absolute.
- Empty state CTA "Create first model" scrolls to `model-name` with `setTimeout 250ms` — no focus trap announcement.
- `ModelDetail` `versionsListQ` N+1 sequential fetch (`for vid of vids await`) — should be `Promise.all` with concurrency limit.
- Bilingual `模型 Models` header vs English-only `ModelDetail` `← Models` — decide: CN first + EN sub (`opacity-60`) per Layout rail, or EN-only. Currently mixed.
- Dual `err &&` + `create.isError && !err` blocks render same style — collapse to one derived `errorMessage`.
- `Card` default is `rounded-2xl` but some inner blocks use `rounded-xl` vs `rounded-[24px]` — scale is respected, but mixing 16px/12px intentionally is fine.

## Questions to Consider

- If the upload is the moment trust is won or lost, why does it share equal card weight with the metadata block?
- What would a single, staged header look like: `Upload → Validating (12s) → Deploy` — instead of three equal sections?
- Does the version table need seven columns at once, or one strong row (Tag · State · Detection) with a drawer for the rest?
- What if every ID/hash were one tap to copy with a "Copied" inline check — how much operator time would that save per session?
