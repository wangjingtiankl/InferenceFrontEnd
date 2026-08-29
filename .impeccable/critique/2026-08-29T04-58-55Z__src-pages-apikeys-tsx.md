---
target: keys
total_score: 20
p0_count: 1
p1_count: 2
timestamp: 2026-08-29T04-58-55Z
slug: src-pages-apikeys-tsx
---
# Critique — src/pages/ApiKeys.tsx (密钥 API Keys)
Method: dual-agent (A: AssessmentA-DesignReview-3 · B: AssessmentB-DetectorBrowser)
Date: 2026-08-29 · Slug: src-pages-apikeys-tsx

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | `list.isLoading` is plain `text-zinc-500` “Loading…” (L170) with no `aria-busy`/pulse vs Dashboard parity; errors lack `role=alert`/Retry; org guard (L79) uncontained. |
| 2 | Match System / Real World | 3 | Bilingual H1 correct, but `prefix masked` + `active` jargon (L184/188) unexplained. |
| 3 | User Control and Freedom | 1 | Irreversible `Create` (L127) with no revoke/delete/rotate in list (L181-191) — leak cannot be undone in-console. |
| 4 | Consistency and Standards | 2 | 6 zinc vs `oklch` token drifts; loading/error patterns diverge from Dashboard Badge+Retry standard. |
| 5 | Error Prevention | 1 | `useState('playground')` prefill (L50) + no duplicate check vs `keys` (L178) encourages `409`; no `maxLength`, no confirmation before secret shown once. |
| 6 | Recognition Rather Than Recall | 2 | `lastKey` → `k.prefix` linkage requires manual prefix recall; no “you just created →” visual link between Create and List. |
| 7 | Flexibility and Efficiency | 2 | No filter/sort/prefix-copy for 30-key wall; Enter-to-create implicit but no `onSubmit`. |
| 8 | Aesthetic and Minimalist Design | 3 | Clean `space-y-6` paper cards, but header redundancy (L103-107) + dark `Raw response` footer (L199-204) adds noise. |
| 9 | Error Recovery | 2 | `ApiError code: message` diagnoses (L68/173) but no Retry button, no `aria-invalid` on Input, `err` cleared on next mutate with no preservation. |
| 10 | Help and Documentation | 2 | “Plaintext is shown once” hints (L118/138/166) but no `Bearer sk-*` snippet, no scope glossary, no docs link. |
| **Total** | | **20/40** | **Adequate instrument, weak control loop** |

Rating band: 20/40 — Acceptable aesthetic (3), brittle control & prevention (1s). Paper trust is undermined by missing revocation and a11y/contract drift, not by decoration.

## Anti-Patterns Verdict

**Does this look AI-generated? No — CLEAN (1 near-miss).**

**LLM assessment:** ApiKeys passes every absolute ban per DESIGN.md §1+§6: no `border-l-4` side-stripe (alerts are full `border border-amber-200/red-200`), no `background-clip:text` gradient, no glass on cards (`bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]` only), no hero-metric, no tiled identical grids (two distinct cards, not N× icon+heading), no `01/02/03` scaffolding, no `clamp()` overflow on bilingual H1. Single mono kicker “Secure API access” (L104 `font-mono text-xs`) is one deliberate kicker — voice, not AI eyebrow grammar. The amber `Copy now — shown once` block (L138-145) and masked-only list (`k.prefix ?? 'sk-…'` L184) read operator-grade, not decorative. Near-miss: if a second card added the same mono kicker it would tip to eyebrow slop.

Product bans also pass: no decorative motion, no reinvented affordances (native Input/Button/`<details>`), no modal laziness (plaintext inline, not trapped), no heavy inactive fill. The tell is not slop — it is incompleteness: the Stripe-fluent user trusts the secret disclosure but not the surrounding chrome (no revoke, raw JSON footer).

**Deterministic scan:** `detect.mjs` on `src/pages/ApiKeys.tsx` → **0 findings, exit 0, clean**. On `src/pages` → 0. On broader `src` → 3 warnings, all in `src/index.css:32,38,39` (`design-system-font` for `Public Sans` / `Source Serif 4` / `Jetbrains Mono`). These are **false positives**: DESIGN.md declares all three families canonically (Body serif/sans/mono §3), but `.impeccable/design.json` typographyMeta lacks `fontFamily` bindings so the detector cannot recognize them. Verified by `--no-config` / `--no-design-system` scans returning 0. No waiver needed in ApiKeys; fix is system-level (regenerate design.json or add ignoreValues). Detector and LLM agree: zero true slop in this file.

**Visual overlays:** Browser visualization **not run / not displayable**. Dev server probe `curl --noproxy http://127.0.0.1:5173/` + `Test-NetConnection` → `TcpTestSucceeded: False`, connection refused; no listener on 5173. Fresh-tab navigation, mutation preflight, `live-server.mjs --background` injection, and `impeccable` console channel all **SKIPPED with reason** (no origin to inject into; would orphan a server). No user-visible overlay exists in a [Human] tab. Fallback signal is CLI-only. Static-class audit shows no inline-style mis-tint that visual overlay would have caught beyond the token-drift already noted.

## Overall Impression

A **disciplined secret disclosure inside an unfinished control plane.** The high-stakes moment — amber `break-all font-mono bg-white border-amber-200` code block (L140) + `Copy/Copied` toggle (L91-97) + `setStoredApiKey` Playground persistence (L62) — is the best piece of instrument craft on this route: rare, calm, correct. Everything around it feels prototype-grade: header says the same thing twice, list rows show raw `createdAt` ISO, scopes are `join(', ')` inside one outline Badge, `Raw response` `bg-zinc-900` JSON sits as the page footer, and the power affordance (revoke) simply does not exist. The page earns trust for 8 seconds after “Create” and then spends it.

Biggest opportunity: **close the control loop** — revoke + formatted lifecycle + Playground handoff — and **align to Dashboard’s contracts** (a11y + tokens + Retry) in a 30-minute polish pass. That moves 20/40 → 28+ without changing the paper architecture.

## What's Working

**S1 — Secret disclosure is handled like an archival instrument should.** Amber block L138-150 layers three signals with hierarchy: `font-semibold text-amber-900` urgency header (“Copy now — shown once. Will not be displayed again.”), `break-all font-mono text-zinc-900 bg-white rounded p-2 border-amber-200` machine affordance for copy-paste, and `text-xs leading-4 text-amber-800` procedural footer (“Stored securely for Playground. Keep it secret.”). `handleCopy` via `navigator.clipboard.writeText` + 2000 ms `Copied` flip (L91-97) plus per-org `setStoredApiKey(activeOrgId, key)` (L62/L85) mirrors PRODUCT.md “Practice what we deploy” — the gateway `Bearer sk-*` contract is visible, not hidden.

**S2 — Paper density without filler.** `space-y-6` (lg) + two `rounded-2xl border-[oklch(0.92_0.01_75)] bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]` cards (card.tsx:7) + tonal `border` hairlines only; no icons-for-decoration, no gradient, no glass. List row `flex justify-between gap-4 rounded-xl border bg-white p-3` (L181) with `min-w-0 flex-1` + `shrink-0` Badge solves the long-mono-ID overflow ban that breaks many serif headings. Reads like a log line — correct for a secret store.

**S3 — Defensive envelope handling.** `extractKeys` (L21-33) normalizes 4 shapes (`{keys}` / `{data}` / `{data:{keys}}` / bare array) and `extractPlaintext` (L35-43) guards `sk-` prefix across `{key}` vs `{data:{key}}` — same robustness as Playground’s deployment extraction. List stays masked-only (`k.prefix ?? 'sk-…'` L184) never re-exposes plaintext; comment L198 guards the `<details>` raw dump as masked-only.

## Priority Issues

### [P0] Missing lifecycle affordances — no revoke/delete/rotate, no scopes/expiry, raw dates (Breaks “One path, fully observable”)

- **What:** List row (L181-191) renders `id` mono-xs + `name` + `prefix masked` badge + raw `createdAt` mono-xs + `scopes → active` outline Badge. No `Revoke` (destructive), no rotate, no scope chips, no expiry, no `lastUsedAt`, no pagination/filter/sort, no `createdAt` formatting.
- **Why it matters:** User can mint infinite `playground` keys but **cannot revoke a leaked `sk-*` without leaving the console** (or at all) — the inverse of a security control plane. Scopes shown as comma-joined string (L188) but not selectable at creation → cannot enforce least privilege per PRODUCT.md org-isolation. Raw ISO `createdAt` (L186) + unbounded `keys.map` (L178) turns 30 keys into an unscannable wall.
- **Fix:** 
  - Create Card: add scope checkboxes + expiry `<Select>` (from `src/components/ui/input.tsx` already tokenized) before `mutate()`, validate before `POST /api-keys`.
  - Per-row: `Button variant="destructive" size="sm"` “Revoke” with `ApiError`-shaped `role="alert"` confirmation (`bg-red-50 border-red-200 text-red-700` per card spec) + `DELETE /api-keys/:id` + `invalidateQueries(['api-keys'])`. 
  - Row meta: format `createdAt` via `Intl.DateTimeFormat('en-CA', {dateStyle:'medium'})` with `title={k.createdAt}` preserving ISO; truncate `name` at `max-w-[20ch] truncate`; split `scopes` into individual `Badge variant="secondary"` chips.
  - Add filter Input + `createdAt` sort toggle when `keys.length > 8` to keep log-line density scannable.
- **Suggested command:** `/impeccable harden` (lifecycle + error contracts) — or `/impeccable polish` scoped to ApiKeys if harden feels heavy.

### [P1] Token & a11y contract drift — zinc vs oklch, no parity with Dashboard

- **What:** 6 off-token instances: L104/105 `text-zinc-500` header helpers, L170 `text-zinc-500` Loading, L175 empty, L181 `border-zinc-200`, L183 `text-zinc-900` name, L186 `text-zinc-500` date → should be `text-[oklch(0.50_0.02_55)]` / `text-[oklch(0.21_0.015_55)]` / `border-[oklch(0.92_0.01_75)]` per card.tsx & index.css `--border/--muted-foreground`. A11y parity gaps: Loading no `aria-busy`/`animate-pulse` (Dashboard `Badge aria-busy` has it), errors L156/L173 no `role="alert"` + no Retry (`list.refetch`/`create.reset` not exposed), `<summary>` L201 no focus ring, `Copied` toggle L143 no `aria-live="polite"`. Contrast: `zinc-500` on white 4.48:1 and `oklch(0.50_0.02_55)` ~4.3:1 both **fail AA** at 12px (needs 4.5:1).
- **Why it matters:** Breaks DESIGN.md “Paper trust” — the archival instrument’s promise is that styling is mechanically tokenized. Six drifts is a different author signal; marginal AA fail hurts low-vision; missing `role`/`aria-live` silences the loading/error/copy announcements that Dashboard already gets right.
- **Fix:** 
  - Replace six `text-zinc-*`/`border-zinc-*` with oklch tokens; bump helper `text-xs` to `text-[oklch(0.42_0.015_55)]` (Ink Soft) for 7:1.
  - Loading: `<Badge variant="outline" aria-busy="true" className="animate-pulse">Loading…</Badge>` mirroring Dashboard.
  - Errors: wrap in `<div role="alert">` + `<Button variant="outline" size="sm" onClick={() => list.refetch()}>Retry</Button>` (list) and `create.reset()` path (create).
  - Summary: `className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] rounded"`.
  - Copy: wrap button + add `<span aria-live="polite" className="sr-only">{copied ? 'Key copied to clipboard' : ''}</span>`; promote `size="sm"` → `size="default"` on mobile for 44px tap target.
- **Suggested command:** `/impeccable audit` (systematic token+a11y sweep) → `/impeccable polish`

### [P1] Prefilled generic name + no validation — duplicates and weightless irreversible action

- **What:** `useState('playground')` (L50) + `placeholder="playground"` (L123) prefill the same generic name; guard is only `disabled={!name.trim()}` (L127). No `maxLength`, no `pattern`, no duplicate check vs `keys.some(k => k.name === name.trim())` (L178), no confirmation before `mutate()` whose secret is shown once.
- **Why it matters:** First-timer creates two `playground` rows distinguished only by `id` mono-xs (L183) and `prefix` badge — indistinguishable at scan, may `409` server-side with no inline warning. `422` for long/pattern violation hits after roundtrip. Playground guards the same class of irreversible gateway call with `isDeploymentInvalid` + focus trapping; ApiKeys has no equivalent for the higher-stakes secret issueance.
- **Fix:** Default `useState('')` with `placeholder="e.g. playground-ci"` (like Playground’s example prompt); add `maxLength={64}` on Input; inline warning `{keys.some(k=>k.name===name.trim()) && <p role="alert" className="text-xs text-amber-700">Name already exists — choose a unique name</p>}` and disable Create while duplicate; consider 1-click confirmation microcopy change on first click (“Create — shown once → Copy?”) rather than a heavy modal.
- **Suggested command:** `/impeccable clarify` (form copy + validation language) or `/impeccable harden`

### [P2] Header redundancy + weak contract scent

- **What:** H1 “密钥 API Keys” (L103 serif 2xl) + mono xs “Secure API access” (L104) + body sm “Organization-scoped keys for secure inference access.” (L105-107) = 3 lines for 2 ideas. CardDescription (L117) repeats header’s “Plaintext is shown once — store it securely.” The rail already labels `密钥 Keys`, so L104 adds no navigation scent.
- **Why it matters:** Wastes ~64px above the fold (critical on `lg:hidden` bottom-tab per DESIGN.md), lowers scannability for instrument users, and never names the actual contract (`Bearer sk-*` · `?orgId` · `gatewayFetch /v1/*` · `prefix logged only`) that Playground and Dashboard already surface.
- **Fix:** Collapse to one helper: `<p className="text-sm text-[oklch(0.50_0.02_55)] max-w-[65ch]">Org-scoped Bearer tokens for gateway inference · <span className="font-mono text-xs">sk-…</span> prefix logged, plaintext shown once.</p>` — drops mono kicker, adds contract specificity in ≤65ch. Keep CardDescription but tighten to “Shown once — copy now. Stored to this browser for Playground prefill only.” to name the actual persistence boundary (L62 `setStoredApiKey` → localStorage) instead of vague “Keep it secret.”
- **Suggested command:** `/impeccable clarify` or `/impeccable typeset`

### [P2] Debug disclosure as page footer — `Raw response` `<details>` as peak-end violation

- **What:** `details.mt-4 > summary.cursor-pointer text-xs text-zinc-500 “Raw response” > pre.bg-zinc-900` (L199-204) renders `JSON.stringify(list.data,null,2)` even when `extractKeys` normalized successfully; it is the last element on the page, dark `zinc-900` on paper-white.
- **Why it matters:** Peak-end rule: page ends on an unfiltered envelope dump (may contain `orgId`, pagination, internal scopes arrays) — signals “TODO survived review.” Introduces a second high-contrast `zinc-900` block competing with the amber secret block, violating the restrained palette and restating that the console is unfinished. Useful for Billing/GPU observability but not as permanent footer on a secret store.
- **Fix:** Gate by `{import.meta.env.DEV && keys.length > 0 && <details>}` or move to `/api-keys/debug` sibling route; replace prod footer with low-noise helper: `<Link to="/playground" className="text-xs text-[oklch(0.42_0.015_55)] underline-offset-4 hover:underline">Go to Playground → key prefilled</Link>` to close the loop that L62/L85 already implement silently.
- **Suggested command:** `/impeccable polish`

## Persona Red Flags

**First-Timer (new ML engineer, first org, first key):** Prefill `useState('playground')` L50 + placeholder identical → assumes “playground” is required, mints duplicate without realizing name is just their label. Double helper (L104 mono + L105 body) reads as two features, raising anxiety before first click. After create, amber footer “Stored securely for Playground. Keep it secret.” (L145) promises persistence but provides no `Link to="/playground"` CTA — the silent `getStoredApiKey(activeOrgId)` prefill (L85) is undiscoverable. `Raw response` dark JSON as closing (L201) intimidates — looks like an error dump to a newcomer.

**Power User (platform engineer, 20 keys, leak rotation, automation):** No revoke/rotate (L181-191) — leaked `sk-*` cannot be killed without raw API; breaks PRODUCT.md “without leaving the console.” No bulk/filter/sort/pagination: `keys.map` with `space-y-2` becomes an unscannable wall at 30 rows. `scopes` as `join(', ')` inside one `Badge outline` (L188) conflates scopes with liveness `active`; no per-scope chip for least-privilege audit. Prefix copy for log correlation requires manual highlight of tiny `secondary` Badge text (L184) — no click-to-copy.

**Low-Vision (WCAG AA, best-effort per PRODUCT.md):** `text-zinc-500` and `text-[oklch(0.50_0.02_55)]` at 12px on white = 4.48:1 / ~4.3:1 → **fail AA 4.5:1** (header helper L104, Loading L170, empty L175, createdAt L186). No `aria-busy` (L170) / `role="alert"` (L173/L156) / `aria-live` (L143 Copied) → screen reader gets no loading/error/copy announcements (Dashboard does). `<summary>` L201 has `cursor-pointer` but no `focus-visible:ring` → keyboard focus invisible. `Button size="sm" h-8` (L142) 32px tap target < 44px on mobile bottom-tab.

## Minor Observations

- ORG guard `return <div text-sm text-zinc-600>` (L79) sits outside any `Card` with no icon, no link to org switcher rail — feels dropped vs Dashboard’s `Card + Button Upload model` empty state.
- `Input className="font-mono"` (L124) on human-chosen Name — mono mis-applies “Mono Means Machine” (should be sans; mono is for `sk-*`/IDs).
- `void getStoredApiKey(activeOrgId)` in render (L85) does localStorage I/O each render; wrap in `useEffect` like Playground does (L88-93) to keep render pure.
- Create and list errors share identical `bg-red-50 border-red-200 text-red-700` without an extracted `<InlineError>` + Retry pattern (Dashboard’s `errorMessage()+refetch`).
- `Badge variant="secondary" bg-zinc-100` vs token `bg-[oklch(0.98_0.012_75)]` — tokenize; `prefix ?? 'sk-…'` ellipsis U+2026 correct.
- Raw `k.createdAt` ISO rendered verbatim mono-xs (L186) — format via `Intl.DateTimeFormat` with `title` preserving ISO.
- `flex gap-2` row L119 `items-end` Input+Button — tight at 320px viewport; consider `flex-col sm:flex-row` stack.

## Cognitive Load Assessment

**Pass:** Single focus (create+manage sequential), Chunking ≤4 (Create: input+button+conditional block = 3; List rows 2 chunks), Labeling (`Label htmlFor="apikey-name"` L120), Decision points ≤4 (name free-text, Copy binary, raw disclosure binary — no overload).
**Fail:** Working memory — `lastKey` amber code (L140) must be linked to `k.prefix masked` row (L184) by manual prefix recall, no visual bridge. Consistency — zinc vs oklch drift + Dashboard-expected `Badge animate-pulse`/`role=alert`/Retry patterns diverge. Error prevention — prefill + no `maxLength`/duplicate check/confirmation for irreversible secret (see P1). Progressive disclosure narrowly passes (`details` Raw) but per-row disclosure missing: `id`/`createdAt`/`lastUsed` crammed into one row with no `▸ Details` expansion.

## Emotional Journey

Anxious entry → under-cautious affordance → peak anxiety/relief couplet → flat/dubious end. Entry: naked org guard (L79) or redundant 3-line header (L102-107) lowers confidence. Create affordance feels too easy — “Plaintext is shown once” at 13px muted (L118) is insufficient friction before an irreversible `sk-*` mint. Peak (L135-150): amber block correctly pairs anxiety (“Copy now — shown once”) with high-contrast `break-all` code + `Copy/Copied` 2s flip — relief is sharp but evaporates after 2s with no persistent ✓/“stored for Playground” badge, no `aria-live`. End: list rows end anticlimactically (`{scopes|active}` badge + raw ISO date), and `Raw response` dark `zinc-900` dump (L199-204) as final element violates peak-end — memory colors as “engineer tool, not polished console.” Recovery gap: no durable proof copy succeeded, no next-step `→ Playground` link that the silent `setStoredApiKey` persistence (L62) already enables.

## Questions to Consider

- If plaintext is the only moment the secret exists, why does “Create” cost one click with zero confirmation while “Revoke” costs infinity (it doesn’t exist)? Does the asymmetry reflect platform semantics or an unfinished recovery path?
- What does “Stored securely for Playground. Keep it secret.” (L145) promise to a security-fluent reviewer when `setStoredApiKey` (L62) writes to per-org `localStorage`? Should copy name the boundary: “Saved to this browser for Playground prefill (localStorage) — not on our servers”?
- Would gating `Raw response` by `import.meta.env.DEV` and ending instead on `Go to Playground → key prefilled` raise trust more than any palette tweak?
- If you cut one of the two header helpers (L104 mono vs L105 body) to hit the 65ch cap, which line actually moves the user forward?
- Is `placeholder="playground"` + `useState('playground')` a lintable bug or a style choice? What would a duplicate-name guard cost versus the `409` support ticket it prevents?
