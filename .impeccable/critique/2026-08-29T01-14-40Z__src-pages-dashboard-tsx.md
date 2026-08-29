---
target: dashboard
total_score: 24
p0_count: 0
p1_count: 2
timestamp: 2026-08-29T01-14-40Z
slug: src-pages-dashboard-tsx
---
# Critique — src/pages/Dashboard.tsx — 2026-08-29

Method: dual-agent (A: AssessmentADesignReview · B: AssessmentBDetector)
Target: F:/InferenceFrontEnd/src/pages/Dashboard.tsx
Slug: src-pages-dashboard-tsx
Total: 24/40 — Acceptable (calm but under-instrumented)

## Design Health Score — Nielsen 10/40

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | No skeleton/Badge shows raw ready.status leak ('pending'); counts show '—' with no aria-busy; 9/10 state machines hidden |
| 2 | Match System / Real World | 3 | Bilingual 总览/Dashboard + 5-step lifecycle copy correct; Inference card euphemizes SSE/gateway |
| 3 | User Control and Freedom | 3 | All cards Link to reversibles; no-org state has no inline escape (must find header org switcher) |
| 4 | Consistency and Standards | 3 | Tokens honored (rounded-2xl, outline rounded-xl, serif/sans/mono); Badge inside <p> CardDescription nests invalidly |
| 5 | Error Prevention | 2 | Defensive unknown-cast count parsers hide API drift vs enforcing openapi contract; no org-switch guard |
| 6 | Recognition Rather Than Recall | 2 | Generic CTAs Manage/View/Open Playground; Quick start steps unlinked — must recall where sizing lives |
| 7 | Flexibility and Efficiency | 2 | No accelerators: counts not clickable, no recent model, no Cmd+K, no clay primary |
| 8 | Aesthetic and Minimalist Design | 4 | Paper-instrument restraint textbook — true-white, paper lifts only, no gradients/glass; only deduction is flat grid |
| 9 | Error Recovery | 1 | Query isError silent (retry:1 but no InlineError/Retry); 404/503/cold_start never explained |
| 10 | Help and Documentation | 2 | Quick start is only help — dead ol text, no Links/docs/org isolation guidance |
| **Total** | | **24/40** | **Acceptable — ship after P1 state-visibility fixes** |

Cognitive load: 4/8 fails (Single focus, Helper noise, Immediate feedback fail; Chunking, Working memory, Hick's law, Density, Motion pass). Entry decision 4 items at limit; quick-start 5 items exceeds but informational.

## Anti-Patterns Verdict

**AI slop? No — but under-designed.** Committed paper-instrument execution. No cream wash (body oklch(1 0 0)), no gradient text, no glassmorphism, no side-stripe, no eyebrows, no numbered scaffolding abuse. The 1-5 ol is a real lifecycle sequence (DESIGN allows). The near-miss is the identical 3-card grid: grid md:grid-cols-3 + 3× identical CardHeader→Title→Description→Content→outline sm is the SaaS 3-up template at equal weight. Reads as unfinished, not generated.

**Deterministic scan:** Dashboard.tsx **CLEAN — 0 findings** in all modes (with/without DESIGN.md, with/without config, exit 0, raw []). Pages dir: 2 advisories (Login.tsx:164 10px, Register.tsx:176 10px off ramp — micro-label fine print, not Dashboard). src: 5 findings (index.css:32 Public Sans, :38 Source Serif 4, :39 JetBrains Mono flagged as not declared + 2 font-size above). Full project: 9 findings (adds index.html Google Fonts link). All 3 font flags are **false positives** — DESIGN.md typographyMeta declares Source Serif 4 / Public Sans / JetBrains Mono; detector case/normalization mismatch. oklch paper/ink/clay/sage tokens in Dashboard correctly not flagged. Detector caught nothing the LLM missed on Dashboard; LLM caught the grid/slips the detector cannot (template semantics ≠ token violation).

**Visual overlays:** No overlay. live-server.mjs available (port 8400, /detect.js 220KB) but no vite dev server at :5173, no browser automation (puppeteer/playwright not installed, chrome-devtools MCP unavailable). Component TSX needs vite to render — injection skipped with concrete reason, not faked.

## What's Working

1. **Paper-instrument discipline is complete** — Body oklch(1 0 0) + Card rounded-2xl border 0.92 shadow 0_4px_16px/0.04 + Button outline rounded-xl + Badge pill + trio (serif H1 clamp 1.75-2.25 tracking -0.02, Public Sans 14/1.6, JetBrains Mono counts) is 1:1 DESIGN.md. No beige, no glass, no gradient, no side-stripe. Earns archival trust. (Dashboard.tsx:71-73, card.tsx:5, index.css :root)
2. **Progressive density correctly placed** — Dashboard sparse (3 counts + gateway + 5-step guide) vs Models dense form/list and Deployments 9-state polling tables. Calm overview / dense detail split matches PRODUCT principle 4. space-y-6 + gap-4 breathing room.
3. **Mono Means Machine honored for counts** — Badge counts font-mono text-xs via stateBadge (available→success emerald, ready→success else secondary). Machine-produced counts set in mono, not serif. Sage via success variant confirms liveness without stealing clay CTA.

## Priority Issues

### [P1] Invisible async states — loading and failure are silent
Where: Dashboard.tsx:12-33 queries + 74-75 Badge + 88-94 counts.
Why: Nielsen 1 & 9 fail. Models/Deployments show spinners/InlineError/Retry; Dashboard shows '—' or raw ready.status ('pending' leaks TanStack internals). First load looks broken; operator cannot diagnose 401 vs 404 vs 500. Cognitive checklist Immediate feedback FAIL.
Fix: Skeleton or Badge outline Loading when models.isLoading/deployments.isLoading (aria-busy). InlineError with Retry on isError (reuse ApiError code:message, details font-mono xs collapsed). Map health Badge via HealthProbe logic: isLoading→Checking outline, isError→danger 'API down' title=error.message, ok→success Operational, else warning — never expose raw query status string.
Suggested command: /impeccable harden

### [P1] Identical 3-card grid with no primary — One Clay Rule violated by absence
Where: Dashboard.tsx:79-161 grid md:grid-cols-3.
Why: Flat hierarchy — three equal outline CTAs (Manage/View/Open Playground) force Hick's choice with no guidance. PRODUCT bans identical grids; DESIGN Do: vary decomposition. Dashboard adds no efficiency over left rail; Alex the daily deployer gains nothing.
Fix: Introduce asymmetry. When modelCount===0||null, promote Models to clay default 'Upload model' primary; demote others to outline ghosts. Or densify: Models/Deployments as compact stat row with mono counts, Inference as muted paper-warm block without card border. Keep ≤1 clay per screen.
Suggested command: /impeccable layout

### [P2] Count duplication + '—' null state unreadable
Where: Dashboard.tsx:88-99, 114-126.
Why: Cognitive noise + placeholder confusion. Badge '3' + span '3 models' duplicates; '—' reads as en-dash bug. stateBadge('ready') for >0 implies success even if all deployments failed — semantic mismatch. CardDescription as <p> containing Badge <span> nests invalidly.
Fix: Badge alone + CardTitle suffices; remove duplicate span. For null (loading) show pulse '—' aria-label loading; for 0 show '0' secondary + helper 'No models yet — upload weights to begin' linking to /models. Move Badge from CardDescription to CardHeader trailing or CardContent metric row (make description div or use asChild). Aggregate deployment badge: any ready→success else warning.
Suggested command: /impeccable clarify

### [P2] Quick start is dead text — 5 steps without links or state awareness
Where: Dashboard.tsx:149-168.
Why: Nielsen 6 & 10 fail. Only onboarding for new orgs is unlabeled static ol; forces recall of where 'Plan sizing' lives (Deployments). No progress — same 5 steps every visit even after 3 models exist.
Fix: Link each li: 1 → /models Upload weights, 2 → ModelDetail validation, 3 → /deployments sizing, 4 → /playground, 5 → /training. Dim completed steps via counts (models>0 dim step 1). Add mono subtext teaching contract: POST /artifacts/blobs/init-upload, ?orgId=, gatewayFetch Bearer sk-* /v1/*.
Suggested command: /impeccable onboard

### [P2] Health badge diverges from canonical HealthProbe and leaks query state
Where: Dashboard.tsx:10-15 ready query (shared health-probe key, refetch 30s) + 74-76 Badge vs HealthProbe.tsx:10-13.
Why: Consistency + trust. Two health signals on same page can disagree (header Operational vs dashboard warning). Raw ready.status fallback can render TanStack internals ('loading'/'idle').
Fix: Reuse <HealthProbe /> in header area or align mapping exactly: isLoading→outline Checking…, isError→danger API down, ok→success Operational, else warning unknown. Remove fallback to ready.status. Keep shared queryKey cohesion but share variant mapping too.
Suggested command: /impeccable polish

## Persona Red Flags

**Alex — Platform Engineer, daily deployer (primary for dashboard per table):**
- No state-machine visibility: badge '2 deployments' hides how many are provisioning/loading/failed/scaled_to_zero — exactly the 9-state machine Alex lives in. Must click through to learn.
- Zero accelerators: counts not clickable, no 'latest: llama-3-70b · provisioning (42s)' shortcut. Outline buttons require precise hit vs clay primary.
- Stale-org risk silent: '0 models' may mean wrong org via localStorage activeOrgId; no org-context line ('Viewing acme · id') in main area, only tiny header pill — may duplicate model in wrong org.

**Sam — Org Admin / Governance (primary for admin surface):**
- No cost/governance signal: needs spend/quota/GPU capacity hint — rail has Billing/Observability but dashboard shows zero summary.
- Health badge without timestamp/history: 'Operational' vs warning gives no flap/cold-start frequency.
- No-org state worst for Sam: 'No organization selected' Card tells to select from header but if Sam must create org, no inline CTA.

**Jordan — First-Time Joiner (inclusion check):**
- Cold org (0/0) shows equal weight to Inference — cannot tell happy path is upload-first. Should nudge 'Start here: Upload weights' clay.
- Bilingual 总览 Dashboard mixed zh+en without context may confuse en-only Jordan.
- Step 5 'Train with datasets when ready' promises training before dataset exists — jargon before first model; should gate step 5 behind hasModel.

## Minor Observations
- CardDescription misuse holds Badge+span but renders <p> — move metric to CardContent or make Description a div.
- Button sm h-8 (32px) below 44px touch target — tight at ≤390px.
- Inference description 'Secure API access...' could be mono truth 'Bearer sk-* via gatewayFetch /v1/*'.
- No-org Card has no CTA to create org inline.
- h1 leading-[1.1] correct per DESIGN display 1.1, but Models.tsx drift to leading-none.

## Questions to Consider
- Should the central instrument be a live state rail — 'models 3 (2 available ·1 validating) · deployments 2 (1 ready ·1 provisioning) · gateway Operational' — rather than three equal boxes?
- With one clay action earned, should 0-model orgs promote 'Upload weights' as sole clay CTA and demote Inference until a deployment is ready?
- What if each Quick start step were state-aware and dimmed when complete, turning onboarding into a living checklist?
- Share queryKey 'health-probe' to coalesce /ready — should you also share HealthProbe's variant mapping or reuse the component so badges never disagree?
