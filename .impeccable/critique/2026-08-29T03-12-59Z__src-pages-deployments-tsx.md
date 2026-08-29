---
target: deployments
total_score: 27
p0_count: 0
p1_count: 2
timestamp: 2026-08-29T03-12-59Z
slug: src-pages-deployments-tsx
---
# Critique: Deployments (src/pages/Deployments.tsx + DeploymentDetail.tsx) — 2026-08-29

Method: dual-agent (A: AssessmentA · B: AssessmentB)
Target: src/pages/Deployments.tsx + src/pages/DeploymentDetail.tsx
Score: 27/40 — Acceptable — Good bones, workflow clarity needs hardening

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Polling truth exists (DEPLOYMENT_POLL_MS 3s) but not surfaced per-row; list Badge static |
| 2 | Match System / Real World | 4 | — |
| 3 | User Control and Freedom | 2 | No cancel/delete for provisioning runaway |
| 4 | Consistency and Standards | 3 | 4-col Sizing vs 3-col Deploy grid drift; Select vs Input type size |
| 5 | Error Prevention | 2 | Free-text versionId + silent gpuType default allow invalid submit |
| 6 | Recognition Rather Than Recall | 2 | Duplicated gpuType/Count forces recall across cards; safeSlice hides model |
| 7 | Flexibility and Efficiency | 2 | No Cmd+Enter, no recent shortcut, expert still tabs 7 inputs |
| 8 | Aesthetic and Minimalist Design | 4 | — |
| 9 | Error Recovery | 2 | Failed shows badge only — no Create replacement CTA |
| 10 | Help and Documentation | 2 | tp:2 pp:1 + idleTimeout + cost /s vs /h unexplained |
| **Total** | | **27/40** | **Acceptable** |

## Anti-Patterns Verdict

**LLM assessment: PASS — No AI slop (high confidence).** Archival instrument holds. No side-stripe border-l (cards use full hairline rounded-2xl border-[0.92]), no background-clip:text gradient, no glassmorphism (cards bg-white opaque 0.04 paper lift, plan block paper-warm 0.98 opaque), no hero-metric, no identical card grid (Sizing 4-col form+preview vs Deploy 3-col+dual CTA vs List rows — intentionally varied), no eyebrows, no 01/02/03 scaffolds, no overflow (text-balance clamp + break-all + truncate + overflow-x-auto + safeSlice(0,8)). Product bans: body true white, clay disciplined (1 per card when plan exists, two clays sequential not competing), sage confirms only. Motion calm: transition-colors + single animate-pulse dot.

**Deterministic scan:** 0 findings for Deployments.tsx + DeploymentDetail.tsx across all flag variants (with config, --no-config, --no-design-system, direct engine). Directory scan of src/pages (17 files) proves detector functional: 2 advisory design-system-font-size on Login.tsx:164 / Register.tsx:176 (10px off ramp) — outside target, arguable false positive (DESIGN.md allows 10-11px mono captions). No findings hidden by config.

**Visual overlays:** Not available — no dev server on :5173/:3000 (netstat empty, curl fails, vite 6.3.5 installed but not running, liveServer null). TSX targets use regex-only mode by design; URL-mode Puppeteer render would require `pnpm dev` + live-server injection. Static evidence above is complete; re-run `detect.mjs --json http://localhost:5173/deployments` after starting dev server for live DOM overlay.

## Overall Impression

Gut: the most disciplined surface in the repo — paper hierarchy, mono machine truth, clay rarity all correct — but workflow flatness undercuts it. Three equal Cards with identical serif Titles read as islands, not Step 1 → Step 2 → Observe. The strongest moment is DeploymentDetail Progress (badges + → + aria-current + idle branch) — legible state machine. The weakest is the Deploy gate where `Preview resources` clay sits beside ghost `Deploy without preview` — contradictory affordances at the commit moment. Trust wobbles at failed/cold_starting, exactly where reassurance must peak.

Single biggest opportunity: make Sizing → Deploy a single staged path (not two editable gpuType sources) and surface recovery at failed.

## What's Working

1. **Sizing→Deploy contract made visible.** POST /sizing/plan → plan.gpuType/Count/tp/pp/vramBreakdown/costPreview with validated badge + green pulse dot + JSON pre bg-zinc-900 mono. Deploy consumes plan verbatim (Planned vs Manual hint). Engineer sees billable truth before commit — practices what it deploys.

2. **Paper-instrument discipline under density.** Even with 7-9 inputs, calm holds: Cards white rounded-2xl 0.04 lift, helpers muted 0.50, hairline 0.92, single clay per action, sage only for validated/live. Serif commands (Display clamp 1.75-2.25 + CardTitle 1.125 tight) / sans operates / mono transcribes — never mixed.

3. **Detail state machine legible.** DeploymentDetail Progress textual (creating→provisioning→loading→ready with →, idle branch, cold_starting→provisioning path, failed terminal) plus aria-current="step". Companion Field/Value table + gated Playground CTA (ready/idle) + collapsed Raw JSON — shows state, not chrome.

## Priority Issues

### [P1] Deploy gate contradictory — disabled clay vs ghost escape
**What:** Deploy card shows `Deploy — needs preview` clay disabled (`!plan`) alongside ghost `Deploy without preview` enabled (Deployments.tsx:305-335).
**Why it matters:** Two adjacent CTAs say opposite things. Expert who knows gpuType hesitates: is preview mandatory? Violates One Clay Rule / one path, fully observable.
**Fix:** Collapse to one CTA: `Preview resources` clay until validated → morphs to `Deploy — validated` clay. If manual must remain, make explicit secondary outline `Skip preview (advanced)` with tooltip about INSUFFICIENT_VRAM + server validate, moved to Sizing footer. Add aria-describedby linking disabled state to helper, not just title.
**Command:** /impeccable clarify

### [P1] Duplicated GPU controls across Sizing and Deploy
**What:** gpuType/Count edited in both Sizing grid (col 3-4) and Deploy grid (col 3) via shared effectiveGpuType state (Deployments.tsx:218-296).
**Why it matters:** IA duplication forces recall + drift (plan auto-sets both, manual Deploy edit overwrites Sizing silently). Pushes field count to 8-9, burning 7±2 budget.
**Fix:** Keep gpuType/Count only in Sizing Plan. Deploy shows read-only `Planned: H100×2` (or Manual) with Edit link scrolling to Sizing. Remove duplicate Selects; add Override collapsible if needed that calls validate-override explicitly.
**Command:** /impeccable layout

### [P2] Flat card hierarchy — Preview→Deploy not staged
**What:** Sizing Plan, Deploy, Deployments List all Card rounded-2xl same weight, identical CardTitle serif 1.125 (Deployments.tsx:197-360+).
**Why it matters:** Three equal cards imply equal weight when flow is strictly sequential. New org sees islands, not path. Breaks Progressive density.
**Fix:** Stage visually: faint instrumental trail above cards (`· → ·` mono) without numbered scaffolding; or Sizing as primary (inset plan block paper-warm) + Deploy as dependent (muted description `Step 2 — uses validated plan`). Demote List to table without Card chrome when not empty.
**Command:** /impeccable layout

### [P2] Recovery at failed/cold_starting leaves operator alone
**What:** Detail failed shows red badge only; list failed row only badge; cold_starting→provisioning static text; endpointUrl `Available when ready` not actionable (DeploymentDetail.tsx:205-260).
**Why it matters:** Contract: failed is terminal `create new`, cold_starting triggers 503 Retry-After 5s. Highest-stakes moment gets least help — peak-end valley.
**Fix:** Failed: inline red-50 recovery block with code:message + CTA `Create replacement` (Link to /deployments?modelId=&versionId=) + View logs. Cold-starting: amber block `Cold start — retrying in 5s (provisioning)` with countdown derived from DEPLOYMENT_POLL_MS. List: failed rows get trailing Replace link.
**Command:** /impeccable harden

### [P3] Accessibility + silent polling
**What:** Duplicate id `dep-gpuType` in Sizing (256) and Deploy (290) breaks label association; table lacks caption/scope; polling state change not aria-live; disabled Deploy only title tooltip (Deployments.tsx:256,290; Detail table).
**Why it matters:** Low severity but erodes instrumental credibility; screen reader links both labels to last Select.
**Fix:** Rename to `sizing-gpuType`/`deploy-gpuType`, add table caption `Deployment configuration` + scope cols/rows, add aria-live polite region for Badge state change or elapsed `provisioning · 42s`, add aria-describedby on disabled CTA.
**Command:** /impeccable polish

## Persona Red Flags

**Alex — Platform Engineer, daily deployer (primary):** (1) Stale-org risk silent — ?orgId from localStorage invisible, may size for wrong org; needs `Deploying to acme (org_abc)` line. (2) No elapsed/poll progress — provisioning 30-120s but Badge static; needs `provisioning · 42s` + polling dot. (3) Version recall — list shows v:safeSlice but not modelName; with 10 models must recall mapping.

**Jordan — First-timer, cold org:** (1) Gate confusion most severe — two Deploy buttons before any model exists; may hit INSUFFICIENT_VRAM via ghost and blame VRAM not flow. (2) Empty Sizing as first impression — 4-col `select or paste` + `No GPU catalog` feels broken, not `Start here → Upload weights` link. (3) Jargon before value — TP/PP, idleTimeout 300s, cost /s vs /h without gloss.

**Sam — Org Admin / FinOps:** (1) CostPreview buried mono small, no total projection; needs `¥0.42/s · ~¥1512/h · 4×H100` explicit. (2) No NO_CAPACITY pre-check surface at Sizing — wasted Deploy click. (3) List hides spend signal — no cost column or scaled_to_zero savings hint; must open Detail per row.

## Minor Observations

- Label htmlFor id collision `dep-gpuType` duplicated — last wins.
- Detail duplicate CardTitle `Details` twice (meta + Raw JSON) — rename second Raw payload/Diagnostics.
- safeSlice vs break-all transition jarring — add copy button for id.
- Plan validated badge solid sage vs stateBadge success emerald-100 — consolidate to one sage token.
- Sizing hints `Required` vs `Required · Available versions only` inconsistent punctuation.
- thead bg 0.98 text 0.50 low contrast ~3:1 — bump to 0.42 if needed.
- Button sm h-8 (32px) below 44px touch — use h-9 for Deploy primary.
- Detail `Deployment not found` red-50 block vs generic list error — distinguish cross-org 404 per contract.

## Questions to Consider

- If sizing is truth before spend, why does ghost `Deploy without preview` teach preview is optional while server enforces validate-override anyway?
- Which gpuType is canonical when Sizing and Deploy disagree after plan — and would a read-only Planned chip + Edit anchor teach the opaque plan contract more honestly?
- Three equal Cards imply three equal jobs, but job is linear size→deploy→observe — would a faint `· → ·` timeline make islands a path without numbered scaffolding?
- Failed is terminal — no resume, only create new. Why does Detail end with Raw JSON not `Create replacement with same plan`?
- For Jordan cold, is `tp:2 pp:1` signal or noise — should plan block graduate human `Validated for 70B on 4×H100 — ¥0.42/s` → machine JSON rather than raw mono first?
