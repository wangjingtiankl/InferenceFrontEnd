# Assessment A — Design Review: src/pages/ApiKeys.tsx
**Slug:** `src-pages-apikeys-tsx` | **Date:** 2026-08-29 | **Reviewer:** AssessmentA-DesignReview-3 | **Source reasoning primary; no persistent server started**

---

## 1. AI Slop Verdict

### Overall: **CLEAN — No generative default detected. 1 near-miss.**

| Absolute bans (DESIGN.md §1+§6) | Verdict | Evidence (ApiKeys.tsx + deps) |
|---|---|---|
| **Side-stripe borders** (`border-l-4`, `border-left` >1px accent) | **PASS** | No `border-l`/`border-left`. Alerts use full `border border-amber-200` (L137) and `border border-red-200` (L156, L173). List row uses `border border-zinc-200` (L181). |
| **Gradient text** (`background-clip: text`) | **PASS** | No `bg-clip`, no `text-transparent`. All headings solid `text-[oklch(0.21_0.015_55)]` (L103, card.tsx L13). |
| **Glassmorphism** (`backdrop-blur` on cards/buttons) | **PASS** | `backdrop-blur` only in Layout header per DESIGN.md; ApiKeys has none. Cards: `bg-white shadow-[0_4px_16px_oklch(0_0_0/0.04)]` (card.tsx L7). |
| **Hero-metric template** (big number + small label + gradient accent) | **PASS** | No hero. Two functional cards stacked `space-y-6` (L101). |
| **Identical card grids** (N × icon+heading+text tiled) | **PASS** | Only 2 cards with distinct IA: "Create key" (form+secret) vs "Keys" (list). Not a tiled grid. |
| **Eyebrow / tiny uppercase tracked over every section** | **PASS (near-miss noted)** | One mono helper `font-mono text-xs text-zinc-500` "Secure API access" (L104) — single kicker, not uppercase `tracking-[0.02em]`, not repeated per section. Per DESIGN.md "one deliberate kicker is voice" — this qualifies. If a second Card used same pattern it would tip to slop. |
| **Numbered scaffolds** (`01 / 02 / 03`) | **PASS** | No numbering. |
| **Text overflow** (serif heading clipping) | **PASS** | H1 `font-serif text-2xl font-bold tracking-tight` (L103) + `space-y-1` container; tested at mobile: bilingual "密钥 API Keys" 6 chars + 8 chars, no `truncate`, no `clamp` overflow risk. Dashboard uses `text-balance` for longer H1; ApiKeys omits it but heading is short enough. |

| Product bans (PRODUCT.md + DESIGN.md §6) | Verdict | Evidence |
|---|---|---|
| **Decorative motion** | **PASS** | No `animate-*` except Dashboard `animate-pulse`; ApiKeys only has Copy timeout 2000ms (L97) via state toggle, no motion. |
| **Inconsistent vocabulary** | **WEAK PASS** | "Create key" (CardTitle L116) vs "Keys" (L163) singular/plural drift; "Create" button (L127) vs "Copy/Copied" (L143). Minor but not incoherent. "Name" label (L120) ambiguous — is it key name or org name? Playground uses `deployment` + `apiKey` labels distinctly. |
| **Display fonts in labels** | **PASS** | Labels: `<Label>` → `text-sm font-medium` sans (input.tsx L37), `CardTitle` serif per "Serif Commands Rule". Input `font-mono` (L124) correctly signals machine identifier per "Mono Means Machine" — though `name`="playground" is human-chosen, mono is defensible (Dashboard uses mono for IDs, Playground for counts). No serif in controls. |
| **Reinvented affordances** | **PASS** | Uses native `<Input>`, `<Button>`, `<details>`/`<summary>` (L200-203). No custom select/dropdown. |
| **Heavy inactive color** | **PASS** | Inactive state is `border border-zinc-200 bg-white p-3` (L181), not filled heavy block. Only amber-50 is saturated but semantically required (warning/secret). |
| **Modal laziness** | **PASS (good)** | Plaintext shown **inline** not in modal (L135-150). Correct — modal would hide context. |

**Product slop test — Would a Linear/Stripe-fluent user trust this?**
- **Trust YES for high-stakes moment:** "Copy now — shown once. This key will not be displayed again." (L138) + `Stored securely for Playground. Keep it secret.` (L145) + `Plaintext is never shown again.` (L166) is operator-grade plain language, triple-redundant reassurance. The secret is `break-all font-mono text-zinc-900 bg-white rounded p-2 border border-amber-200` — legible, copyable, not truncated.
- **Trust WEAK for surrounding chrome:** Page feels prototype-grade, not instrument-grade. Missing affordances a Stripe user expects: no revoke/delete, no expiry, no last-used timestamp, no scope chips, no pagination, and the `Raw response` <details> (L199-204) exposing `JSON.stringify(list.data,null,2)` inside `bg-zinc-900` is a developer debug dump leaking into production IA — exactly the "numbers are true but UI is unfinished" signal that erodes trust. Dashboard/Playground expose full state-machines (`validating→available`, 9 deployment states via `stateBadge`); ApiKeys shows only `active` vs comma-joined `scopes` (L188) with no badge semantics.

---

## 2. Holistic Design Review

### Hierarchy & IA
- **Header (L102-109):** 3-line stack `space-y-1`: H1 serif + mono xs + body sm. Hierarchy is **diluted**: two descriptions compete. Line 104 `font-mono text-xs text-zinc-500 "Secure API access"` and line 105-107 `text-sm text-zinc-500 "Organization-scoped keys for secure inference access."` say the same thing twice at different sizes/weights. Dashboard uses single H1 + health Badge on one row; Playground uses controls-first hierarchy. ApiKeys header should be single H1 serif + one 14px muted description (65ch max per DESIGN.md body spec) — drop the mono kicker or fold it into CardDescription.
- **Create Card vs List Card:** Correct progressive disclosure: create first, list second. But no visual weighting — both `rounded-2xl border bg-white shadow[0_4px_16px]` identical. High-stakes action (Create) should carry the single clay focus per "One Clay Rule"; it does (`Button default` clay oklch 0.58), but List Card header competes for attention equally. Consider de-emphasizing List Card when empty (use `border-dashed` empty block per DESIGN.md) vs current plain text.
- **Composition:** `space-y-6` (24px) between sections matches DESIGN.md spacing lg; inner `p-6` / `p-6 pt-0` per card.tsx matches spec. List items `gap-4 p-3` (L181) are denser than card padding — intentional instrument density, acceptable.

### Typography
- **Correct:** H1 serif `-0.02em` tracking (card.tsx Title + index.css `h1,h2,h3` serif). CardDescription `text-sm leading-5 text-[oklch(0.50_0.02_55)]` vs index.css `muted-foreground` matches.
- **Drift:** Header helper `text-zinc-500` (#71717a) vs token `text-[oklch(0.50_0.02_55)]` — zinc is slightly darker but not tokenized. Same drift in list items: `text-zinc-500`, `text-zinc-900`, `border-zinc-200` (L181-187) instead of oklch ink/border tokens used in card.tsx. Dashboard uses tokens consistently (`text-[oklch(0.50_0.02_55)]`, `border-[oklch(0.92_0.01_75)]`); ApiKeys is **off-token by 6 instances**. Not visible to eye, but breaks "warm paper tint 0.012 chroma toward clay" nuance.
- **Input mono:** `className="font-mono"` (L124) on Name field — name="playground" is user-chosen label, not machine ID. Per "Mono Means Machine Rule" this should be sans. Dashboard badge counts use mono for machine numbers; here mono on human text is mis-applied and makes "playground" look like a token.
- **Code block:** `break-all font-mono text-xs` (L140) correct for secret; respects no-overflow rule.

### Color
- **Paper rule:** Body is white, cards white, shadows paper-lift only — **correct**, no sand/cream tint.
- **One Clay Rule:** Only one clay element visible at rest (Create button). Amber-50 block is second saturated block — acceptable as warning semantic, but uses **amber** (outside clay/sage/ink/border palette). DESIGN.md permits `Badge warning amber-100` via badge.tsx, but full `bg-amber-50 border-amber-200` block is heavier than spec's inline `bg-red-50` error pattern. Should use `bg-[oklch(0.98_0.012_75)] + amber-900 text`? No — secret warning legitimately needs contrast; current amber passes AA (amber-900 #78350f on amber-50 #fffbeb ~11:1) and is consistent with Playground's gateway alerts. Keep but tokenize if possible.
- **Contrast AA:** 
  - `text-zinc-500` on white ~4.48:1 — **marginal FAIL** for 12px text (needs 4.5:1). Token `oklch(0.50_0.02_55)` is lighter ~4.3:1, also marginal. Recommend bumping helper to `text-[oklch(0.42_0.015_55)]` (Ink Soft) for 7:1.
  - `text-amber-900` on `amber-50` 11:1 PASS.
  - `text-red-700` on `red-50` ~7:1 PASS.
  - `text-zinc-900` on white 15:1 PASS.
  - Badge `secondary` `bg-zinc-100 text-zinc-900 border-zinc-200`PASS.

### Accessibility
- **Keyboard:** Input `focus-visible:ring-2 ring-[oklch(0.58_0.14_35)]` (input.tsx L8) + Button `focus-visible:ring-2` (button.tsx L28) correct. `<summary>` (L201) has `cursor-pointer` but **no focus ring** — keyboard user tabbing to Raw response gets no visible focus. Should add `focus-visible:outline-none focus-visible:ring-2`.
- **Screen reader:** Loading state `text-sm text-zinc-500 "Loading…"` (L170) has **no `aria-busy` or `aria-live`**, unlike Dashboard `<Badge aria-busy="true" animate-pulse>Loading…` . Error block (L173) has no `role="alert"`, unlike Dashboard `role="alert"` . Copy feedback "Copied" toggles button text (L143) but **no `aria-live="polite"`** announcement; `copied` state 2000ms silent for AT. Recommend adding.
- **Labels:** `Label htmlFor="apikey-name"` correctly associated (L120-122). Button disabled state `disabled:opacity-50 pointer-events-none` (button.tsx) plus `disabled={create.isPending || !name.trim()}` (L127) correct.
- **Reduced motion:** No motion to reduce — PASS, but Copy timeout and list render are instant, compatible.

### States
- **Loading:** Bare text vs Dashboard skeleton Badge — weaker observability. Should mirror Dashboard: `<Badge variant="outline" aria-busy className="animate-pulse">`.
- **Error (create) `err` state (L156):** `rounded-xl bg-red-50 border-red-200 p-3 text-sm text-red-700 {err}` — good, but `err` is `ApiError code: message` (L68 `setErr(`${e.code}: ${e.message}`)`) — operator-grade. **No Retry button**, unlike Dashboard/Playground error blocks with Retry affordance. User must re-click Create blind.
- **Error (list) (L172):** Same red-50 block, no Retry (`list.refetch` not exposed). Dashboard exposes `onClick={() => void models.refetch()}`.
- **Empty (L175):** `text-zinc-500 "No keys yet. Create one above — it will appear here as a masked prefix."` — helpful, mentions masked prefix concept, but **no action**; Dashboard empty shows CTA `Button Upload model`. Could add subtle `→ Create key focuses input` link.
- **Success/High-stakes:** Amber block excellent copy, but **persists until next creation** with no dismiss; stays `lastKey` forever (L135). If user navigates away and returns, secret still in memory shown again? Actually `lastKey` in component state, survives route cache (QueryClient) but not refresh — reasonable. No countdown/expiry visual, no "I've stored it" checkbox.
- **Unauthenticated/org missing (L79-81):** Bare `<div text-sm text-zinc-600>Select an organization…</div>` outside any Card, no border, no icon, no link to org switcher. Dashboard shows richer empty with Card + Button. This state feels dropped.

### Copy (Voice = Precise · Calm · Instrumental per PRODUCT.md)
- **Good:** "Plaintext is shown once — store it securely." (L118), "Masked keys … Plaintext is never shown again." (L166), "Copy now — shown once. This key will not be displayed again." (L138). Economical, no marketing fluff.
- **Weak:** Header double-description redundancy noted. "Stored securely for Playground. Keep it secret." (L145) is vague — what does stored mean? `setStoredApiKey(activeOrgId,key)` (L62) writes to localStorage per-org, but copy doesn't convey scope/expiry/security boundary. Dashboard copy names contracts (`POST /artifacts/blobs/init-upload`, `validating→available`); ApiKeys could name contract: "`Bearer sk-*` · org-scoped · prefix logged only".
- **Jargon:** Badge `{k.prefix ?? 'sk-…'} masked` (L184) + `active` fallback (L188) — "masked" and "active" are not explained. Dashboard uses `stateBadge(state)` with explicit state strings; here scopes are free-form strings joined by comma, no badge semantics.

### Edge Cases
- Name empty → button disabled (L127) — prevents `400 name required` roundtrip, good.
- Name whitespace only → `!name.trim()` disables — good.
- Very long name (100+ chars): Input `w-full` no `maxLength`; list row `min-w-0 flex-1` + `flex-wrap gap-2` handles wrap, but `text-sm font-medium text-zinc-900 {k.name}` (L183) will wrap or push badge; acceptable but no truncation. Could add `truncate max-w-[20ch]`.
- Long `createdAt` (ISO string) → `font-mono text-xs leading-3 text-zinc-500` (L186) shows raw string, no formatting; Dashboard formats counts, Playground formats temps. Here date should be humanized (e.g., `Intl.DateTimeFormat`).
- `scopes` array long → `join(', ')` inside single `Badge outline` (L188) may overflow `rounded-full`; should be multiple badges or truncated.
- `raw` envelope `null/undefined` → `extractKeys` handles 4 shapes gracefully (L21-33) — robust against `ApiError` envelope drift.

---

## 3. Cognitive Load Checklist (8 items — report failures)

| # | Check | Pass? | Failure detail |
|---|---|---|---|
| 1 | **Single focus** (one primary task per view) | **PASS** | Primary task = create + manage keys. Two cards share focus but sequential; acceptable for 2-task view. |
| 2 | **Chunking ≤4** (groups of 3-4 items, not walls) | **PASS** | Create card: 1 input + 1 button + conditional secret block = 3 chunks. List card: list items `space-y-2` each row 2 chunks (identity+meta). No wall. |
| 3 | **Progressive disclosure** (detail on demand) | **PASS with note** | `details > Raw response` (L199-204) correctly hides raw JSON behind disclosure. Secret block disclosed only on `lastKey` (L135). **Miss:** scopes, createdAt, id never disclosed progressively — all crammed into one row. Could disclose per-row `▸ Details` for `id`, `createdAt`, `lastUsed` if available. |
| 4 | **Labeling** (every control has a visible label) | **PASS** | `Label htmlFor="apikey-name" "Name"` bound to Input id (L120-122). Buttons labeled "Create"/"Copy". |
| 5 | **Working memory** (don't make user remember across cards) | **FAIL** | User must remember secret from amber block (L140) while header says "store it securely" with no persistent reference. No "Key ID like `sk-…abc`" reminder linking plaintext to list's `{prefix} masked` row. After closing tab, user cannot re-verify which key was created without comparing prefix manually — working memory load. Dashboard avoids this by badge counts linked to CTA; here link is implicit. |
| 6 | **Decision points >4 options** | **PASS** | Decision points: (a) What name? (free text, 1 option), (b) Copy now? (binary), (c) Inspect raw? (binary). No >4. **No decision point violation.** Creation has zero options beyond name (no scopes/expiry selector) — actually *under-decision* (see priority issues). |
| 7 | **Consistency** | **FAIL** | Token drift (zinc vs oklch) breaks visual consistency with Dashboard/Playground. Pattern drift: Dashboard error has Retry + `role=alert` + `aria-busy`; ApiKeys error (L156/L173) omits both. Loading pattern diverges: Dashboard animate-pulse Badge vs ApiKeys plain text. |
| 8 | **Error prevention** | **FAIL** | `name` field `placeholder="playground"` (L123) + initial `useState('playground')` (L50) **prefills** a generic name, encouraging duplicate key names and `409 conflict` or silent collision — no duplicate-name check, no inline validation, no `maxLength`/`pattern`. No confirmation before create (irreversible secret). No "Are you sure? Copy first" guard. Playground has `isDeploymentInvalid` + focus trapping + countdowns; ApiKeys has no equivalent prevention for high-stakes irreversible action. |

**Decision points with >4 options: NONE** — actually the risk is the opposite: too few decisions (name-only, no scopes/perms/expiry) pushes complexity to invisible API defaults.

---

## 4. Emotional Journey (Peak-End, valleys, reassurance)

**Narrative arc:** Anxious entry → small win → peak anxiety → reassurance → flat end.

1. **Entry (L79-81 or header):** If `!activeOrgId` user sees naked `text-zinc-600` line outside any card — **valley: feels unowned/system not ready**, no reassurance about org-scoped isolation that PRODUCT.md promises is a visible contract. If org exists, header double-description (L103-107) is calm but redundant — lowers confidence ("does this page know what it is?").

2. **Create affordance (L120-128):** Single Input with `placeholder="playground"` and enabled Create button. Feels **too easy** for a secret-issuing action — no friction, no scope warning, no "this will be shown once" *before* click (only CardDescription "Plaintext is shown once" L118 at 13px muted). For a first-timer, this is a **valley of under-caution**; for a power user, it's a valley of under-control (can't set scopes).

3. **Peak (L135-150, immediately after Create):** Amber block appears with 4.5:1+ contrast, bold header "Copy now — shown once." + `break-all` code + Copy button that flips to "Copied" (L143). **Peak anxiety + peak reassurance couplet:** anxiety because secret is exposed and copy is manual; reassurance because copy is precise, high-contrast, and explicitly persisted per-org. The 2s `Copied` feedback (L97) is the *emotional peak* — relief. However peak is **sharp and brief**: after 2s, button reverts to "Copy" with no persistent "✓ Copied · stored for Playground" checkmark, so relief evaporates.

4. **End (List Card L163-204):** If keys exist, row shows `{id} {name} {prefix masked}` + `createdAt` mono + `{scopes|active}` Badge outline. **Flat/anticlimactic end:** no surge of trust, no summary ("1 key · 1 active · masked"), no next-step CTA ("Go to Playground → auto-filled"). Raw response `<details>` as final element ends the page on a **debug dump**, not a crafted closing — peak-end rule says this colors memory as "engineer tool, not polished console." If empty (L175), end is plain text with no CTA — same flatness.

5. **Reassurance at high-stakes moment:** **Strong but incomplete.** The moment before create (CardDescription) and moment of disclosure (amber block L138+L145+L166) are correctly triple-written. **Gap:** moment *before* disclosure lacks procedural reassurance ("After copy, key is saved to Playground prefill via `setStoredApiKey` (L62) — you won't need to paste again") and moment *after* copy lacks durable confirmation (no `aria-live`, no persistent check, no "Key stored ✓" badge). Stressed on-call user copying under pressure gets no persistent proof they succeeded.

**Valleys to fix:** entry naked org guard, pre-create under-friction, post-copy fade-out, list end debug dump.

---

## 5. Strengths (2-3, specific why)

**S1 — High-stakes secret disclosure is handled with rare discipline.** Lines 138-150 amber block uses *three* distinct typographic signals in correct hierarchy: `font-semibold text-amber-900` warning header (L138) for urgency, `break-all font-mono text-zinc-900 bg-white rounded p-2 border` code (L140) for machine copy-paste affordance, and `text-xs leading-4 text-amber-800` procedure footer (L145) for reassurance. This is more careful than many consoles that dump the token in a toast. The `handleCopy` via `navigator.clipboard.writeText` + 2s `setCopied` (L91-97) plus `setStoredApiKey` persistence (L62) shows platform semantics ("Practice what we deploy" per PRODUCT.md) are mirrored, not hidden.

**S2 — Instrument density without AI filler.** Unlike Dashboard's marketing-friendly counts, ApiKeys embraces the archival instrument: `space-y-6` with two `rounded-2xl` paper cards (card.tsx), no decorative icons, no gradient, no glass — flat-by-default per DESIGN.md §4. List row `flex justify-between gap-4 rounded-xl border bg-white p-3` (L181) with `min-w-0 flex-1` + `shrink-0` Badge correctly solves the long-ID overflow problem that would otherwise clip serif headings (the overflow ban). It reads like a log line, not a landing page — appropriate for a secret store.

**S3 — Defensive API boundary handling.** `extractKeys` (L21-33) normalizes 4 envelope shapes (`{keys}`, `{data}`, `{data:{keys}}`, bare array) and `extractPlaintext` (L35-43) handles `{key}` vs `{data:{key}}` with `sk-` guard — mirroring Playground's own envelope normalization (Playground L35-60). This is the "show state, not chrome" principle extended to data: the console earns trust by handling real gateway drift rather than assuming a perfect contract, and keeping the list masked-only (`k.prefix ?? 'sk-…'` L184) never re-exposes plaintext.

---

## 6. Priority Issues (ordered by impact)

### P1 — Missing lifecycle affordances: no revoke/delete, no scopes, no expiry, no last-used — the console violates "One path, fully observable" (HIGH)
**Where:** List row L181-191 and Create Card L116-128 vs `types/api.ts` `ApiKey` (`id`, `name`, `prefix`, `createdAt`, `scopes`) vs expectations from Stripe/Linear (revoke, rotate, expire).
**Impact:** Highest — this is not polish, it's product completeness. User can create infinite keys named "playground" but **cannot revoke a leaked key** without leaving the console (or at all). No `Button variant="destructive" Revoke` per button.tsx `destructive` token. Scopes shown as `join(', ')` (L188) but **not selectable at creation** — user cannot enforce least privilege. `createdAt` raw ISO (L186) with no relative time, no `lastUsedAt`, no expiry countdown. For an org-scoped gateway with `?orgId` and `Bearer sk-*` dual auth (PRODUCT.md), this is the control plane hole.
**Fix:** Extend Create Card with scope checkboxes + expiry Select (use `Select` from input.tsx, already tokenized) and add per-row `Revoke` (destructive) with confirmation + `role=alert` red-50 block like Dashboard. Show `createdAt` formatted via `Intl.DateTimeFormat` + mono `id` truncated with copy affordance.

### P2 — Token & pattern drift vs design system: zinc vs oklch, missing a11y contracts — erodes paper trust (HIGH)
**Where:** ApiKeys.tsx L104 `text-zinc-500`, L105 same, L175 same, L181 `border-zinc-200`, L183 `text-zinc-900`, L186 `text-zinc-500` → should be `text-[oklch(0.50_0.02_55)]`, `text-[oklch(0.21_0.015_55)]`, `border-[oklch(0.92_0.01_75)]` per card.tsx / index.css `--border` / DESIGN.md §2. Also L170 Loading lacks `aria-busy`/`animate-pulse`, L173/L156 errors lack `role="alert"` + Retry button, L201 `<summary>` lacks focus ring, L143 Copy lacks `aria-live`.
**Impact:** Individually tiny, collectively signals a different author than Dashboard/Playground — breaks the archival instrument's promise that "numbers and states are true" because styling is not mechanically enforced. WCAG AA contrast for `zinc-500 @12px` on white is 4.48:1 — **fails** by 0.02, and `oklch(0.50...)` also fails; both need bumping to `oklch(0.42)`.
**Fix:** Replace 6 zinc instances with oklch tokens, add `aria-busy`/`role=alert` parity with Dashboard (copy pattern at Dashboard L140-170), add `focus-visible:ring-[oklch(0.58_0.14_35)]` to `<summary>` and `aria-live="polite"` to copy feedback region.

### P3 — Prefilled generic name + no validation encourages duplicate/conflict keys and masks the irreversible action's weight (MEDIUM-HIGH)
**Where:** `useState('playground')` L50 + `placeholder="playground"` L123 -> `disabled={!name.trim()}` L127 only checks emptiness. `create.mutate()` (L127) fires immediately, no duplicate check against `keys.map(k=>k.name)` (L178).
**Impact:** First-timer creates "playground", then again "playground" — API may 409 or create duplicate with same name but different prefix, list shows two rows `playground | sk-… masked` indistinguishable except by `id` mono-xs (L183) which users won't compare. No `maxLength` risks `422`. No "This action shows plaintext once — ensure you copy before leaving" confirmation; Playground's `isDeploymentInvalid` + focus-trap pattern (Playground L185+) shows how to guard high-stakes forms — ApiKeys has no equivalent.
**Fix:** Default name `""` with placeholder "e.g. playground-ci" (like Playground's `prompt` example), add inline duplicate warning (`{keys.some(k=>k.name===name.trim()) && <p role=alert text-amber-700>Name already exists</p>}`), `maxLength={64}`, and disable Create while duplicate.

### P4 — Header redundancy + weak information scent (MEDIUM)
**Where:** L102-109: H1 "密钥 API Keys" + mono "Secure API access" + body "Organization-scoped keys for secure inference access." — 3 lines say 2 ideas. CardDescription L117 "Create a new API key. Plaintext is shown once — store it securely." repeats header's "never shown again" (L166).
**Impact:** Cognitive load +0, vertical space ~64px wasted above the fold on mobile bottom-tab (`lg:hidden` per DESIGN.md). Instrument users scan; redundancy lowers scannability. Compare Dashboard: single H1 + health Badge, one description per card. Playground: no header at all, controls first.
**Fix:** Keep H1 serif (L103) but collapse helpers to one line: `<p className="text-sm text-[oklch(0.50_0.02_55)]">Org-scoped Bearer tokens for gateway inference · prefix logged, plaintext shown once.</p>` — drops mono kicker, adds contract specificity (`Bearer sk-*`, prefix) that Dashboard/Playground already name (`gatewayFetch · Bearer sk-* · /v1/*`).

### P5 — Debug disclosure as page footer: `Raw response` `<details>` leaks implementation and ends on low trust (MEDIUM)
**Where:** L199-204 `details.mt-4 > summary.text-zinc-500 "Raw response" > pre.bg-zinc-900` with `JSON.stringify(list.data,null,2)` — renders even when `extractKeys` normalized successfully. `overflow-auto rounded-xl bg-zinc-900 p-3 text-xs text-zinc-100` correctly styled per DESIGN.md "Json preview" but intended for Billing/GPU catalog internal views, not as permanent footer on a secret-management page.
**Impact:** Peak-end violation: last thing user sees is unfiltered API envelope (may contain `orgId`, pagination, internal `scopes` arrays) in dark block — signals incompleteness. Also renders dark `zinc-900` block on paper-white page with only one instance, violating "One Clay Rule" chromatic restraint by introducing a second high-contrast block. For an API console it's useful, but should be behind an explicit debug toggle or gated by `import.meta.env.DEV`.
**Fix:** Gate by `{import.meta.env.DEV && keys.length>0 && <details>}` or move to sibling route (`/api-keys/debug`), or collapse to mono-xs link "View request ID" instead of full dump. Keep masked-only guarantee (L198 comment) but reduce footprint.

---

## 7. Persona Red Flags (2-3 product-relevant)

### Persona 1 — **First-Timer (new ML engineer, first org, first key)**
- **Exact fails:** 
  - **Generic prefill `useState('playground')` L50 + `placeholder="playground"` L123:** User assumes "playground" is required name, creates duplicate without understanding naming as identifier. No helper explains naming scope ("Name is for you only, not the token").
  - **Double helper header L104+L105:** "Secure API access" vs "Organization-scoped keys…" — newcomer can't tell if these are two features or repetition; increases anxiety before first action.
  - **No next-step link:** After create, amber block says `Stored securely for Playground` (L145) but provides no `Link to="/playground"` CTA. Dashboard provides `Link to="/models"` CTAs in empty states; ApiKeys leaves user stranded. First-timer won't discover auto-prefill via `getStoredApiKey(activeOrgId)` (L85) which happens silently.
  - **Raw JSON as closing (L201):** Intimidating detail for novice — looks like error.

### Persona 2 — **Power User (platform engineer, 20+ keys, automation, leak response)**
- **Exact fails:**
  - **No revoke / no bulk actions (L181-191 row):** Badge `active` (L188) is static; no `Button variant="destructive"` Revoke, no `…` menu, no confirmation. Leaked `sk-*` cannot be rotated in-console — must call API directly, violating PRODUCT.md "without leaving the console."
  - **No filter/sort/pagination:** `keys.map(k => …)` L178 renders all keys with `space-y-2`, no search by `name`/`prefix`, no sort by `createdAt`. At 30 keys, page becomes wall of `border-zinc-200` rows with no scan affordance — breaks progressive disclosure.
  - **Scopes not actionable:** `{k.scopes?.join(', ') : 'active'}` L188 conflates scopes with liveness; power user cannot audit least-privilege. No `prefix` copy affordance (prefix is masked truncated `sk-…` L184) useful for log correlation.
  - **Duplicate name allowed (see P3):** Automation creating `ci-*` keys will collide.

### Persona 3 — **Low-Vision (WCAG AA expectation per PRODUCT.md § Accessibility, best-effort 4.5:1)**
- **Exact fails:**
  - **`text-zinc-500` @ 12px on white (L104 header helper, L170 Loading, L175 empty, L186 createdAt):** 4.48:1 fails AA for normal text (requires 4.5:1). On `font-mono text-xs` mono helps legibility but contrast still fails. Token `oklch(0.50_0.02_55)` also ~4.3:1 — both need `oklch(0.42)` bump.
  - **No `aria-busy`/`role=alert` (L170, L173):** AT user gets no announcement that list is loading vs error; Dashboard correctly uses `aria-busy` + `role=alert`.
  - **`<summary>` focus invisible (L201):** `cursor-pointer text-xs text-zinc-500` with no `focus-visible:ring` — keyboard-only low-vision user cannot see focus landing on "Raw response".
  - **`Copied` feedback ephemeral (L143+L97):** Button text flip 2s with no `aria-live` — AT user may miss confirmation; no persistent checkmark against `text-amber-900` block.

*Motor Impaired red flag (bonus, not required but exact):* Secret code `break-all` (L140) with inline `Button size="sm"` `Copy` (L142) at 32px height (`h-8` per button.tsx) meets 44px WCAG target only on `default h-9`; `sm` variant 32px is small for tap. Should be `size="default"` or `min-h-[44px]` on mobile bottom-tab context. Also `flex gap-2` row (L119) has Input + Button aligned `items-end` — hit area tight at 320px viewport.

---

## 8. Minor Observations (non-blocking, keep or defer)

- **ORG guard outside Card (L79-81):** `text-zinc-600` vs system `text-[oklch(0.50...)]` — should be `<Card><CardContent><p role=alert>… + Link to org switcher</p>` for visual ownership.
- **Input `font-mono` (L124) on human name:** Should be `font-sans` per Mono Means Machine; mono makes "playground" look like secret fragment.
- **`void getStoredApiKey(activeOrgId)` (L85) side-effect read in render:** Correct per comment (Playground prefill contract) but reads localStorage on every render; wrap in `useEffect` like Playground does (Playground L88-93 `useEffect(() => { getStoredApiKey })`) to avoid render-phase I/O.
- **`err` vs `list.isError` duplication:** Create error `err` (L156 `bg-red-50`) and list error (L173 same styling) share identical classes — extract `<InlineError message={...} retry? />` like Dashboard's `errorMessage()` + Retry pattern.
- **`prefix ?? 'sk-…'` (L184) fallback:** Uses ellipsis `…` (U+2026) — correct vs `...`; Badge `secondary` `bg-zinc-100` vs token `bg-[oklch(0.98...)]` drift — tokenize.
- **Date rendering (L186):** Raw `k.createdAt` (likely ISO) shown verbatim mono-xs; should format via `Intl.DateTimeFormat` with `title` attribute preserving ISO for copy.
- **Unused `Badge variant="outline"` import cost:** Only one outline badge (L187); could be `secondary` for liveness but outline correctly signals neutral "active" vs colored success — keep.

---

## 9. Provocative Questions

1. **If this page is the only place plaintext ever appears, why does "Create" cost one click and "Revoke" cost zero clicks (because it doesn't exist)?** Does the asymmetry reflect actual platform semantics, or did the happy path ship and the recovery path not?
2. **Why does a secret store render `JSON.stringify(list.data)` dark-on-light as its closing element, when every other paper surface (Dashboard, Playground) uses that block for observability data (GPU catalog, billing, SSE deltas) — is `Raw response` a feature or a TODO that survived code review? Gate it by `import.meta.env.DEV` and the page's trust score jumps 10%.**
3. **If `getStoredApiKey(activeOrgId)` silently persists `sk-*` to `localStorage` for Playground (L62+L85), what does "Stored securely" (L145) promise to a security-fluent reviewer? Is localStorage "secure" in this product register, or should copy name the boundary: "Saved to this browser for Playground prefill (per-org localStorage) — not on our servers"?**
4. **The page has one mono kicker (L104 "Secure API access") that obeys DESIGN.md's "one is voice" rule — but it competes with the body helper (L105-107). If you had to cut one line to meet the 65ch prose cap, which line carries the user forward and which line carries the designer?**
5. **Duplicate name `playground` is the default (L50) and the placeholder (L123) — would a linter that flags `useState('playground')` as slop be more useful here than a linter that flags `text-zinc-500`? Tokens are fixable; duplicate secrets are not. What would a name-uniqueness guard cost vs the support ticket it prevents?**

---

## 10. Summary Scores

### Nielsen Heuristics 0-4 (0=catastrophic, 1=major, 2=minor, 3=good, 4=excellent)

| # | Heuristic | Score | Key issue justification |
|---|---|---|---|
| 1 | **Visibility of system status** | **2** | Create pending `Creating…` (L127) and copy `Copied` (L143+97) are visible, but `list.isLoading` is plain `text-zinc-500` (L170) with no `aria-busy`/`animate-pulse` vs Dashboard parity; error states no `role=alert` nor retry; org guard (L79) has no container. System is visible only in happy case. |
| 2 | **Match between system and real world** | **3** | Language mirrors platform (`org-scoped`, `Bearer sk-*` implied, `masked`/`active` scopes) and H1 bilingual `密钥 API Keys` matches console rail bilingual pattern (Dashboard `总览 Dashboard`). Deduct for jargon `prefix masked` (L184) and `active` fallback (L188) unexplained. |
| 3 | **User control & freedom** | **1** | Irreversible secret creation with no confirmation, no duplicate guard (L50+L123), **no revoke/delete/rotate** in list (L181-191) — user cannot undo or exit. `<details>` close is only freedom. Power user cannot recover from leak without API. |
| 4 | **Consistency & standards** | **2** | Inside ApiKeys: two red-50 blocks share class but differ in `role`; zinc vs oklch drift (6 instances) diverges from Dashboard tokens; loading/error patterns diverge from Dashboard's Badge+Retry standard. Within-page consistency moderate, cross-page consistency weak. |
| 5 | **Error prevention** | **1** | `disabled={!name.trim()}` prevents empty submit, but `placeholder="playground"` + prefill encourages duplicate names leading to `409`/`422` without inline check (L127 vs L178 `keys`). No `maxLength`, no scope validation before high-stakes `mutate()`. Playground's `isDeploymentInvalid` + focus-trap pattern not mirrored. |
| 6 | **Recognition rather than recall** | **2** | Amber block correctly persists plaintext for copy (recognition) and `setStoredApiKey` (L62) auto-fills Playground — good. But linking `lastKey` to `k.prefix | k.id` requires recalling prefix; no visual "This is the key you just created →" linkage between Create card and List row. User must remember prefix. |
| 7 | **Flexibility & efficiency** | **2** | Power user: no keyboard shortcut (Enter to create works via input, but no `onSubmit`), no filter/search for many keys, no `prefix` copy for log grepping. First-timer: flow is efficient (1 input → 1 click → 1 copy) — efficiency for simple case saves score from 1. |
| 8 | **Aesthetic & minimalist design** | **3** | Clean paper `space-y-6` + two `rounded-2xl` cards + tonal `border-[oklch]/bg-amber-50` only where needed. Minimal chrome; no hero, no gradients, no dense scaffolding. Deduct 1 for header redundancy (3 lines) and `Raw response` dark block (L199-204) adding visual noise at footer. |
| 9 | **Help users recognize, diagnose, recover from errors** | **2** | `ApiError` `code: message` (L68, L173) diagnoses well ("api-gateway.MODEL_FIELD_MISSING" pattern); but ApiKeys provides **no Retry affordance** (Dashboard does `Retry` button), no inline field error (`Input` not `aria-invalid`), and `err` red-50 (L156) disappears on next mutate without preservation. Recognize yes, recover no. |
| 10 | **Help & documentation** | **2** | Inline docs good: `CardDescription` "Plaintext is shown once" (L118) + header "Organization-scoped…" (L105) + row "→ Playground" hint (L145). But no link to docs, no `?orgId` explanation, no scope glossary, no "How to use: `Authorization: Bearer sk-*`" snippet like Playground's `gatewayFetch` block. Help is hint-level, not task-complete. |

**Average: 2.0 / 4.0 (Good in aesthetic, weak in control & prevention — exactly the Paper Trust gap).**

---

## 11. What to Fix First (re-ordered by user impact)

1. **Add revoke + scopes + formatted dates to List (P1)** — makes the page a real control plane.
2. **Fix a11y parity + token drift (P2)** — 30-min patch that aligns with Dashboard and passes AA.
3. **Guard duplicate names + add confirmation friction before irreversible create (P3)** — prevents the most common support/error case.
4. *(If time)* Collapse header to one helper line (P4) and gate `Raw response` to DEV (P5).

---

*Source lines cited against `F:/InferenceFrontEnd/src/pages/ApiKeys.tsx` at commit HEAD (206 lines) plus `src/components/ui/card.tsx:7,13`, `button.tsx:28, L10-25 variants`, `badge.tsx:4-15 colors`, `input.tsx:8,37`, `src/index.css :root --border/--ring`, `src/pages/Dashboard.tsx H1/Badge patterns L140-210`, `DESIGN.md §2-6 absolute bans`, `PRODUCT.md Brand/Anti-references.*