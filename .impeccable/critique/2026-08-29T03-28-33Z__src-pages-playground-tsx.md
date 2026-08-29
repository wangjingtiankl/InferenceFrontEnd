---
target: playground
total_score: 26
p0_count: 0
p1_count: 2
timestamp: 2026-08-29T03-28-33Z
slug: src-pages-playground-tsx
---
# Critique — src/pages/Playground.tsx — 2026-08-29

Method: dual-agent (A: AssessmentA-DesignReview · B: AssessmentB-DetectorEvidence)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Live counts + Warming badge exist, but 5s hold has no countdown ticker and no aria-live; stream auto-scroll not anchored |
| 2 | Match System / Real World | 3 | `Deployment name — determines model` correctly mirrors platform contract `model = deployment.name`, but `Run — Send (SSE)` and `/v1/messages (Anthropic)` assume gateway recall |
| 3 | User Control and Freedom | 3 | Stop (AbortController) + Clear work; abort during 5s cold-start hold not visually signaled; Clear has no undo |
| 4 | Consistency and Standards | 3 | Clay-once, paper cards, mono-means-machine consistent; drift: hand-rolled checkbox + sans Temperature/MaxTokens vs mono Deployment/Key |
| 5 | Error Prevention | 2 | Run disabled until deployment+key present; but free-text deployment typo not blocked, temperature/maxTokens accept NaN/negative/>8192, prompt empty allowed |
| 6 | Recognition Rather Than Recall | 2 | Must recall which `state` values are streamable, where API Keys live, and route semantics; no inline docs, no curl preview |
| 7 | Flexibility and Efficiency | 3 | Stream toggle, 4 routes, per-org key memory, auto-retry cold_start; no history, no prompt templates, no ⌘+Enter, no Copy output |
| 8 | Aesthetic and Minimalist Design | 3 | Paper-white archival calm holds; dense Controls card (7 knobs + 2 helpers + 3 buttons) and twin dark `pre` panes compete slightly |
| 9 | Error Recovery | 3 | `code: message` + `retry_after` surfaced faithfully; recovery weak — no Retry CTA on 429/503, field-level highlight missing |
| 10 | Help and Documentation | 1 | Zero in-surface help: no tooltip for temperature 0–2 / max_tokens 1–8192, no Gateway docs link, no example prompts beyond default |
| **Total** | | **26/40** | **Acceptable — significant improvements needed before users are happy** |

*Cognitive Load: 5/8 checklist failures — HIGH. 7 raw knobs before first Run (Deployment, API Key, Route, Temperature, MaxTokens, Stream, Prompt) = over Miller's 4-item working memory. Chunked as (connect 2 + tune 3 + content 1) would be 6 grouped, but without progressive disclosure newcomers track all 7 raw. Correct fix is collapse tuning behind `details`.*
*Emotional journey: calm arrival (paper H1 + Secure inference badge) → mild anxiety (dual deployment control + obscured key + 4-col param grid) → agency (Prompt rows=3) → decisive commit (single clay Run) → valley on 503/429 without countdown/retry → peak delight when dark `bg-zinc-900` transcript streams. End remembered as streamed tokens (good) unless it ends on 429/503 wall (bad without Retry CTA).*

## Anti-Patterns Verdict

**Does this look AI-generated? No — PASS.**

**LLM assessment:** Playground is a disciplined paper-instrument surface. It carries DESIGN.md tokens faithfully — `oklch(1 0 0)` paper body, `oklch(0.21)` ink, `oklch(0.58 0.14 35)` clay primary with `shadow-[0_2px_8px]` glow only on Run, `oklch(0.92)` borders, `rounded-2xl` cards + `rounded-xl` buttons, Source Serif 4 for H1/CardTitle + Public Sans for labels + JetBrains Mono for every machine string (deployment name, sk-*, `errCode`, `pre` transcription). It rejects every templated SaaS cliché:

- No side-stripe `border-l-*` — alerts use full `border border-red-200 bg-red-50`, cards use full `border`
- No `background-clip:text` gradient text — H1 is solid `text-[oklch(0.21)]`
- No glassmorphism blur cards — cards are opaque `bg-white shadow-[0_4px_16px]`, only Layout header uses allowed `bg-white/90 backdrop-blur`
- No hero-metric template — counts are muted `CardDescription` (`${output.length} characters` at text-sm)
- No identical card grids — `grid lg:grid-cols-2` holds only the paired instrument twins Output/Events with asymmetric mono previews (`text-sm leading-6` vs `text-xs leading-5` + native `details > summary`)
- No tiny uppercase eyebrow per section, no numbered 01/02/03 scaffolds
- No warm cream body — `src/index.css --background oklch(1 0 0)` true paper
- No text overflow — every machine string wrapped via `whitespace-pre-wrap break-words/break-all` + `overflow-auto`

Product bans also pass: `transition-colors` only (no decorative motion), native `<select>` + `<input type=checkbox>` + `details open` (no reinvented combobox/modal), one clay action per screen, inactive states are `outline`/`ghost` not heavy color, errors inline not modal. Minor drift only: hand-rolled checkbox `h-4 w-4 rounded border-[oklch(0.92)]` not from `ui/*`, and Temperature/MaxTokens `Input type=number` stay sans while Deployment/Key are `font-mono` (should unify — mono means machine).

**Deterministic scan:** `node .claude/skills/impeccable/scripts/detect.mjs --json src/pages/Playground.tsx` → `[]` exit 0 — **0 findings**. Engine is live (control run `src/pages` → exit 2 with 2 advisory `design-system-font-size 10px` at Login.tsx:164 + Register.tsx:176, proving DESIGN.md loaded and rules registered). No cream-palette, gradient-text, side-stripe, glassmorphism, or typography antipattern matched in Playground source. Manual source scan confirms: zero `absolute`/`z-`/`999`, zero `overflow-hidden` clipping container, zero `bg-clip-text`.

**Visual overlays:** Skipped — no dev server on `:5173` (vite not running; `curl --noproxy http://localhost:5173/` → Connection refused, proxy → 503). No DOM to inject `detect.js` into. Fallback is CLI static regex for TSX, which was captured above. No clipped-overflow, layout-transition, or rendered-contrast findings available without browser engine — low risk given paper tokens, but not verified visually.

**Synthesis:** LLM and detector agree — clean pass. Detector caught nothing LLM missed (no false positives to flag). The surface's only density/IA costs are intentional product complexity, not slop.

## Overall Impression

Playground passes the archival bar and earns trust where it counts — token fidelity, state-first errors (`code: message` before color), truthful dark transcription (`pre bg-zinc-900`). It just asks too much before the first token. Controls packs 7 knobs at parity in one `CardContent space-y-4` (`grid md:grid-cols-2` + `grid md:grid-cols-4` + `Textarea` + button row), so first-run cognitive load is HIGH (5/8 failures). The next biggest win is not a visual polish but an IA fold: collapse Route/Temperature/MaxTokens behind disclosure and unify Deployment to a single filtered affordance. Do those two and the 26/40 becomes ~31 without touching the calm that makes it believable.

## What's Working

**1. Absolute token fidelity — paper-instrument, not SaaS-cream**
From `h1 font-serif text-2xl font-bold tracking-tight text-[oklch(0.21)]` + `Card rounded-2xl border-[oklch(0.92)] shadow-[0_4px_16px]` to `Button default bg-[oklch(0.58)] shadow-[0_2px_8px…]` to `Badge warning/danger` state palette to `pre bg-zinc-900 text-zinc-100 font-mono` JSON view — every choice is in DESIGN.md vocabulary. The AI-slop audit is a clean sweep.

**2. State-first error design — text before color, code before message**
`errCode font-mono text-xs font-semibold` + `err whitespace-pre-wrap break-all` + `GatewayApiError code includes TOKEN_RATE_LIMITED/COLD_START` + `retry_after` surfaced as `Retry-After ${n}s`. Cold_start shows `Badge warning Warming up` + `text-amber-800 Model is warming up — retrying automatically` immediately on 503, then auto-retries once after `COLD_START_HOLD_MS 5000`. Observability over chrome, per PRODUCT.md "Show state, not chrome."

**3. Truthful machine transcription — dual dark panes**
Output `pre max-h-[420px] min-h-[120px] bg-zinc-900 p-4 font-mono text-sm leading-6` as live transcript plus Events `details open > summary Show events (n) > pre bg-zinc-900 text-xs` raw SSE. Native `details` is the right progressive disclosure: streaming is visible, raw is inspectable, both copyable with `break-words`. Validates "Mono Means Machine."

## Priority Issues

### [P1] Deployment dual control — Input + Select on same `deployment` state doubles the target
**Where:** Controls row 1: `Input value=deployment onChange=setDeployment font-mono placeholder my-deployment` + `Select value=deployment onChange=setDeployment max-w-[220px] — pick —` bound to identical state; options rendered as `{d.name} ({d.state})` with defensive unwrap of 4 response shapes, unfiltered.
**Why it matters:** Two affordances for one identity reads as two fields. Visual load goes from 7 → feels like 8 knobs. Free-text invites typos/whitespace/case mismatch; stale `scaling_down`/`scaled_to_zero` states shown alongside `ready` with no visual filter makes streamability ambiguous. User must recall which states stream — fails Nielsen #5/#6. Platform engineer will type a stale name and get generic `http.404` misread as model-not-found.
**Fix:** Collapse to one searchable combobox: `Input` + `datalist` (or filtered Select) that filters to `ready/idle/available/cold_starting` only, shows `name` mono + `stateBadge` dot, and validates on Run with inline `aria-describedby` error. Link helper "Only active deployments can stream" → `<a href=/deployments>` filtered view. Normalize API unwrap in `lib/api.ts`, not component.
**Suggested command:** `/impeccable layout src/pages/Playground.tsx` (deployment affordance consolidation)

### [P1] Parameter wall — 7 knobs exposed flat in one Controls card
**Where:** `CardContent space-y-4` stacks `grid md:grid-cols-2` (Deployment+Key) + `grid md:grid-cols-4` (Route/Temperature/MaxTokens/Stream) + `Textarea rows=3` + `flex gap-2` buttons — all at equal parity.
**Why it matters:** Working memory ≥4 exceeded before first Run. Temperature (0–2), MaxTokens (1–8192), Route (4 paths) are expert tuning that hides the core task (pick deployment, add key, type prompt, stream). Fails cognitive load #3, #4, #7. Newcomers freeze; experts still pay scan cost every visit.
**Fix:** Fold tuning into disclosure: keep Deployment, API Key, Prompt + Run at top level. Move Route/Temperature/MaxTokens/Stream into `details` "Advanced — Route & Generation" (collapsed by default, persist `localStorage playground_advanced_open`). Add helper + tooltip: Temperature "Creativity 0–2 (default 0.7)", MaxTokens "Upper bound 1–8192", Route "Chat = OpenAI chat, Completions = legacy prompt". Keep Stream default true visible or move inside with `checked` indicator outside. Add `inputMode=decimal/numeric` for mobile.
**Suggested command:** `/impeccable layout src/pages/Playground.tsx` (Controls IA: identity vs tuning vs prompt)

### [P2] Streaming & alerts announced visually but not to assistive tech
**Where:** `coldStart && Badge warning` block, `{err && div border-red-200 bg-red-50}`, Output `pre bg-zinc-900` + `CardDescription {loading ? 'Streaming…' : …}`, Events `details open`, Deployment `Label` without `htmlFor`.
**Why it matters:** WCAG AA working bar requires not color-only + live announcement for polling/SSE. Current: amber Badge has no `role=status aria-live=polite`, err div has no `role=alert`, Output streaming never announces new tokens (reader silent during 5s hold + SSE). Output `pre max-h-[420px] overflow-auto` not focusable for keyboard scroll. Deployment Label not linked to helper. Harms Sam/Casey.
**Fix:** Add `role=status aria-live=polite aria-atomic=true` to coldStart + streaming CardDescription. Err → `role=alert`. Deployment `Input id=pg-deployment aria-describedby=pg-deployment-help` + helper `id`. Output `pre tabIndex={0} aria-label='Model output'` plus separate `aria-live=polite` region for token deltas. Badges keep text label, add `aria-label` with code.
**Suggested command:** `/impeccable audit src/pages/Playground.tsx` (states + a11y live regions)

### [P2] Errors diagnose but not recover — no Retry CTA on 429/503/validation
**Where:** Err `div rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-5 text-red-700 break-all` with conditional `Badge danger 429 TOKEN_RATE_LIMITED` but no button; `coldStart` auto-retries once then falls to generic err after second 503.
**Why it matters:** PRODUCT.md: "happy path and recovery path equally designed." Rate-limit explains `retry after ?s` but offers no action. Second 503 after "retrying automatically" feels like abandonment. Validation errors (`org.missing`, `MODEL_FIELD_MISSING`, `AUTH_MISSING`) sit below button row, not next to failing field — eye must hunt. Nielsen #9 stays 3 not 4.
**Fix:** In err block add contextual affordances: if `status===429` → `Button size=sm variant=outline onClick=run` "Retry after {ra}s" + 1s countdown ticker + link to Billing/usage; if `code includes COLD_START` after retry → "View deployment → /deployments/{name}" + hint "Scaling from zero ~30s"; if validation code → highlight failing Input with `border-destructive ring` + `aria-invalid` + focus it. Cold_start render live `retrying in ${remaining}s` countdown, and honor server `Retry-After` for `COLD_START_HOLD_MS` (currently label uses server value but timeout is fixed 5000).
**Suggested command:** `/impeccable harden src/pages/Playground.tsx` (error recovery: 429/503 + validation field linkage)

### [P2] API Key field obscured with no reveal, Save affordance unclear
**Where:** `Input id=pg-apikey type=password font-mono placeholder sk-...` + `Button size=sm variant=outline Save` that `setStoredApiKey(activeOrgId, apiKey)` on click (also auto-saves on Run); helper "Create an API key in API Keys — it is sent securely…"
**Why it matters:** Dual-auth contract (`Bearer sk-*` vs cookie) invisible beyond label. Password hides key for shoulder-surfing but makes verification (trailing whitespace, truncated paste) impossible. Save vs auto-save on Run are two paths to same effect with no feedback (no toast). Helper is text, not link — wayfinding fails. `AUTH_MISSING` after click, not inline.
**Fix:** Add reveal toggle (`button variant=ghost size=icon aria-label=Show API key` toggling `type=password/text`) + trim on blur/display. Save → transient `Badge success Saved` + `aria-live` "Saved for this org". Link helper to `/keys`. Show bound state "Saved for {activeOrg.name}" when `getStoredApiKey(activeOrgId)` populated. Consider `autoComplete=off spellCheck=false`.
**Suggested command:** `/impeccable polish src/pages/Playground.tsx` (API Key field: reveal + feedback + link)

## Persona Red Flags

**Alex (Power User — ML/Platform engineer, owns model→deploy→stream):**
Playground is Alex's verification bench after a deployment hits `ready`. Red flags: (1) Deployment ambiguity — must map "deployment name determines model" mentally while `Input+Select` shows `failed/scaling_down` alongside `ready` with no streamable filter; will type stale name and misread 503 cold_start as model-not-found. (2) No curl/port mirror — Events shows raw `data:` but not the actual `POST /v1/chat/completions {model, messages, stream, temperature}` payload or masked `authorization: Bearer sk-*` header Alex expects from "Practice what we deploy." (3) Tuning not clamped — `temperature`/`maxTokens` accept NaN/negative/>8192, so fat-finger 4096 > context window produces opaque `break-all` JSON wall.

**Sam (Accessibility-Dependent — screen reader / keyboard-only):**
Surface is keyboard-navigable (native controls) but silent. Cold_start `Warming up` and err `role?` not announced, Output SSE deltas never hit `aria-live`, `pre` not focusable for scroll, Deployment Label not linked via `htmlFor`/`aria-describedby`. Color-only risk is low (text carries code), but contrast `text-[oklch(0.50)]` on white is exactly ~4.6:1 — borderline on paper-warm. Will tab through but miss the 5s hold and token stream.

**Casey (Distracted Mobile — phone one-handed, thumb-only):**
Cognitive cliff: 7 knobs + password key + route jargon `Run — Send (SSE)` before any result, no step indicator, `Clear/Stop/Run` trio subtle. Wayfinding: "Create an API key in API Keys" is text not link, org switcher in Layout header far from `org.missing` error below buttons, `— pick —` hint at `max-w-[220px]` truncates. Error `api-gateway.MODEL_FIELD_MISSING: … retry_after=null` with `break-all` reads as system crash, not "you forgot the deployment" — no field-level red ring.

## Minor Observations

- Temperature/MaxTokens `Input type=number` stay sans — unify to `font-mono` per "Mono Means Machine" (both are machine params).
- Button labels `Run — Send (SSE)` vs `Run — Send` elegant but em dash + parens may wrap at 320px; consider `Run — Stream` shorter.
- Events `details open` by default adds scroll length at zero-state; consider `open={rawEvents.length>0}` to keep first viewport calm.
- `setRawEvents(prev=>[...prev,data])` accumulates unbounded — long streams (8192 tokens) grow array; cap or virtualize after ~200 events.
- `void sseParseStream` + `const _parser = sseParseStream(); void _parser` reads as cargo; keep with `eslint-disable` rather than dual void if needed for strict check §4.3.
- Temperature `step=0.1 min=0 max=2` missing `inputMode=decimal`; MaxTokens missing `inputMode=numeric` — add for mobile keypad.
- `Button variant=ghost Clear` has no confirm — one click wipes successful stream. Add lightweight undo or transient "Cleared — Undo".
- Output `pre min-h-[120px] max-h-[420px]` vs Events `max-h-[420px]` heights matched visually good; Output could use `aria-live` region separate from scrollable `pre`.
- Cold_start stores display string `cold_start retrying in ${ra}s` but Badge only shows "Warming up" — retry seconds lost in UI. Render live countdown.
- Deployment Select 4-shape defensive unwrap is commendable but indicates envelope inconsistency to normalize in `lib/api.ts`.
- Badge `variant=outline font-mono Secure inference` at H1 is perfect archival voice — keep; could earn with `title='Gateway SSE, Bearer auth per org'`.
- Helper `text-xs leading-4 text-[oklch(0.50)]` on white passes AA (~4.6:1) but bump to `text-[oklch(0.42)]` on paper-warm contexts for safety.

## Questions to Consider

- If Playground is the proof that `org isolation → ready → token stream` works without leaving the console, why does success leave no trace outside `useState output` — no link to Observability, no saved run, no curl to replay in CI? Are you designing a demo bench or the operational logbook?
- You avoided the hero-metric template — yet character/event counts are the only metrics shown. What would make Playground feel instrument-like in the archival sense: a timestamp, deployment badge confirming `ready @ <name>`, live `Retry-After` countdown, and `usage: {prompt,completion}_tokens` returned inline?
- Who is the second control for? If an engineer can paste a deployment name they know, and a newcomer needs a guided picker filtered to streamable state, why give both at parity? Choose one primary affordance and make the other the escape hatch.

## Cognitive Load Detail

Failures 5/8 → HIGH. Decision points before Run: 7 raw (Deployment, API Key, Route, Temperature, MaxTokens, Stream, Prompt). At ≤4 working memory, requires grouping into (connect: Deployment+Key) + (tune: Route/Temp/Tokens/Stream) + (content: Prompt) = 3 chunks, but without disclosure newcomers track all 7 separately. Single focus also fails (Controls aggregates 7 controls + helpers + alerts + twin dark previews competing for attention). Progressive disclosure only via Events `details open` (and it's open by default). Working memory burden from API key recall (Keys page) and route semantics.

## Heuristics Detail

Honest 26/40 is mid-tier console: strong on visibility/consistency/aesthetics (all 3), weak on help (1) and recognition/error-prevention (2). Typical for power-tool without teaching layer.
