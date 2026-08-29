---
target: login
total_score: 24
p0_count: 0
p1_count: 2
timestamp: 2026-08-28T14-08-23Z
slug: src-pages-login-tsx
---
# Critique — src/pages/Login.tsx

## Design Health Score — 24/40 — Acceptable

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | Loading only text swap, no spinner/aria-busy; success is silent nav('/') |
| 2 | Match System / Real World | 3 | Clean console language; Login missing placeholders that Register has |
| 3 | User Control and Freedom | 2 | No show-password, no forgot-path, no abort, no ?next return |
| 4 | Consistency and Standards | 3 | Card/Button system-faithful; border-zinc-200 drift + h1 token variance |
| 5 | Error Prevention | 2 | required/type=email only; no caps-lock, no minLength on Login, no aria-describedby |
| 6 | Recognition Rather Than Recall | 3 | Labels visible; recall gap = masked password + no email hint |
| 7 | Flexibility and Efficiency | 2 | No autofocus, no copy-demo, 2-tab flow only |
| 8 | Aesthetic and Minimalist Design | 4 | Exemplary restraint — one paper Card, one clay CTA |
| 9 | Error Recovery | 2 | Raw `${code}: ${message}` log line, off-system red, no field mapping |
| 10 | Help and Documentation | 1 | Zero help; no forgot, no docs, no org-context reassurance |
| **Total** | | **24/40** | **Acceptable — ship with auth-edge fixes before trust pitch** |

## Anti-Patterns Verdict — PASS, intentional Paper × Clay execution

**LLM assessment:** Not AI slop. High confidence. All DESIGN.md absolute bans respected: body `bg-white oklch(1 0 0)` not cream, no `border-l-4` side-stripe (error is full `bg-red-50`), no `background-clip:text` gradient, no glassmorphism (paper lift `0_4px_16px oklch(0 0 0/0.04)` only), no hero-metric, no identical card grid, no eyebrow, no 01/02 scaffold. Palette closed to paper/ink/clay/border/destructive, One Clay Rule honored (single `bg-[oklch(0.58_0.14_35)]` button + clay focus ring). Typography trio correct: `font-serif` for H1, `Public Sans` for body, `font-mono` only for IA mark and demo creds. Generic centered `max-w-sm` card is the expected PRODUCT trope — correct to be boring here. `isDemo` gated by `VITE_DEMO||DEV` removes prod laziness tell.

**Deterministic scan:** CLI regex engine: `src/pages/Login.tsx` — 0 findings. `src/pages` — 0 findings. `src/` — 3 findings but all in `src/index.css` lines 32/38/39 `design-system-font` warnings for Public Sans / Source Serif 4 / JetBrains Mono — false positives (DESIGN.md declares same families; detector case-sensitive mismatch). With `--no-design-system` or `--no-config`: 0 findings — confirms pure false positive. Detector caught nothing the LLM missed on Login; both agree clean.

**Visual overlays (CDP injection):** Live browser injection succeeded via Chrome `remote-debugging-port` + `live-server.mjs` on :8400 (puppeteer unavailable, fallback used). 3 runtime findings all false positives on inspection: (1) `low-contrast 1.0:1 #fff on #fff` on IA clay logo — parser fails to resolve `oklch(0.58 0.14 35)` to RGB, actual clay/white passes 4.5:1; (2) `flat-type-hierarchy 12/14/16/18` — minimal login needs only title 18px/body 14px/mono 12px per DESIGN.md, ratio advisory not real failure; (3) `nested-cards` on demo notice inside Card — demo div is `border-dashed bg-[oklch(0.98_0.012_75)]` muted notice block, not a Card, by design. Overlays rendered at logo and demo notice + top banner, but none are true issues. No cream/gradient/side-stripe hero failures detected live.

## Overall Impression

The calmest, most system-faithful surface in the codebase — paper trust fully intact, one clay CTA, serif/sans/mono disciplined. It nails PRODUCT register minimalism but under-delivers on auth-specific trust: errors are log lines, masked password has no escape, and help is absent. Biggest opportunity: turn `auth.invalid_credentials: ...` into human copy with a recovery path. Two cheap fixes (error mapping + reveal toggle) lift 24 → ~30.

## What's Working

**1) Paper trust fully intact.** `flex min-h-screen items-center justify-center bg-white p-4` → `Card w-full max-w-sm p-8 rounded-2xl border-[oklch(0.92_0.01_75)] shadow-[0_4px_16px_oklch(0_0_0/0.04)]` is textbook Archival Instrument: no tinted body, no gradient, no illustration. Compared to Landing's nested cards, this shows one card used maximally. One Clay Rule perfect.

**2) Type hierarchy surgical.** `h1 font-serif text-lg font-bold leading-none tracking-[-0.02em] text-balance` + `font-mono text-xs tracking-widest` on clay `rounded-[9px]` IA mark + `Public Sans` body via index.css. Demo banner correctly mono because it is machine data — Mono Means Machine honored.

**3) Consistency + progressive disclosure.** Login/Register share identical shell (`min-h-screen` → `max-w-sm p-8` → `mb-6 gap-3` → `space-y-4` → `mt-6 center`), identical `Input h-9 rounded-xl focus:ring-[oklch(0.58_0.14_35)]`, identical footer underline `decoration-[oklch(0.92_0.01_75)]`. `isDemo` gating shows system thinking beyond the component.

## Priority Issues

### [P1] Error handling leaks domain codes, off-system red, no field recovery — `src/pages/Login.tsx:24-33`
- **What:** `catch` builds `${ex.code}: ${ex.message}` rendered as `<div class="rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>` with no `role=alert`, no field mapping, no focus shift. Color is Tailwind `red-50/700` not DESIGN.md `destructive oklch(0.62 0.19 25)`. Error stacks above demo banner (double alert).
- **Why:** Nielsen #9 2/4, emotional valley. Operator must parse `http.401` vs `auth.rate_limited`; no retry hint. Screen readers not announced.
- **Fix:** Map codes to human: 401/invalid_credentials → "Email or password is incorrect. Try again or create an account.", 429 → "Too many attempts. Retry in ${retryAfter}s.", network → "Cannot reach console. Check connection." Keep raw code in `<details><summary>` mono `text-xs` if needed. Add `role="alert" aria-live="polite"` + focus on mount + `aria-describedby` on inputs. Use `rounded-xl` to match inputs and `oklch` destructive token or document red-50 exception.
- **Suggested command:** `/impeccable harden — auth error states and recovery copy`

### [P1] No password visibility toggle, no caps-lock guard — `src/pages/Login.tsx:66-76`
- **What:** `Input type="password" autoComplete="current-password"` with no reveal button, no caps-lock indicator. Same on Register.
- **Why:** Nielsen #5/#3 2/4. Top auth failure mode — especially mobile + `Test1234!` complexity. Blind retry loop after masked typo.
- **Fix:** Wrap Input with `relative` + `absolute right-2` ghost icon button toggling `type=text/password`, `aria-pressed`, eye/eye-off. Preserve clay focus ring. Optional `onKeyUp getModifierState('CapsLock')` → `text-xs text-amber-700` hint. Keep autoComplete.
- **Suggested command:** `/impeccable clarify — auth input affordances`

### [P2] Login/Register parity gap — Login colder — `src/pages/Login.tsx:56-73` vs `Register.tsx:42-`
- **What:** Register has `placeholder="you@example.com"` / `Optional` / `At least 8 characters` helpers + `minLength=8`; Login has no placeholder/helper. Both override `border-zinc-200` vs component default `border-[oklch(0.92_0.01_75)]`.
- **Why:** Nielsen #4/#6. Same field, different affordance feels unfinished; zinc drift breaks border token.
- **Fix:** Add `placeholder="you@example.com"` to Login email (min). Remove `border-zinc-200` overrides (use component default) or replace with `border-[oklch(0.92_0.01_75)]`. Unify radii: error `rounded` → `rounded-xl`.
- **Suggested command:** `/impeccable distill — auth form parity and token cleanup`

### [P2] Missing auth help & reassurance — footer `src/pages/Login.tsx:81-87`, `src/App.tsx:22`
- **What:** Footer only `No account? Create account`. No `Forgot password?`, no help link, no reassurance line. App has no `/forgot` or `/help` route.
- **Why:** Nielsen #10 1/4 + emotional flat. New joiner on `auth.invalid_credentials` has dead end; suggests wrong next step (create duplicate).
- **Fix:** Add secondary row: `<div class="mt-4 text-center text-xs text-[oklch(0.50_0.02_55)]"><a href="/docs#auth" class="underline decoration-[oklch(0.92_0.01_75)]">Need help signing in?</a> · Contact org admin</div>` or `mailto:` placeholder. If no reset, `title="Password reset via org admin"` on link. One `text-xs` line, no new card.
- **Suggested command:** `/impeccable clarify — auth help and reassurance`

### [P3] Polish: no autofocus, text-only loading, low-contrast underline — `src/pages/Login.tsx:59,78,85`
- **What:** No `autoFocus` on `#email`; loading is `Signing in…` text + `disabled` only; footer underline `decoration-[oklch(0.92_0.01_75)]` near-invisible on white.
- **Why:** #1/#7 friction every session; frozen feel on slow `apiFetch` (>800ms).
- **Fix:** Add `autoFocus` to email (both Login/Register). Button: inline spinner `<span class="mr-2 h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white">` + `aria-busy`/`aria-live="polite"`. Bump underline to `decoration-[oklch(0.88_0.01_75)]`. Reorder error below demo or add stacking gap.
- **Suggested command:** `/impeccable polish — auth micro-interactions`

## Cognitive Load — 5/8 pass — low load, messaging gaps

Working memory: 4 chunks (email, masked password, Login vs Register location, status). Demo adds 5th — still ≤4-5, under 7±2 limit.

- [x] Single focus — one clay CTA, no org picker
- [x] Chunking — `space-y-4` + `space-y-2` groups, 2 fields only
- [x] Labels always visible — `Label htmlFor` not placeholder-only
- [x] Hierarchy top→bottom — IA+title → demo/error → email → password → CTA → footer
- [ ] Inline helpers where format matters — Register has them, Login does not
- [ ] Immediate feedback — loading text only, error with no focus/announce
- [ ] No jargon — `code: message` leaks domain codes
- [x] Visual chunking — `Card p-8 rounded-2xl` + `p-4` outer isolates auth

## Emotional Journey — Calm → Familiar → Hesitation → Flat end

Arrival (from `/` or `Protected → /login`): Neutral-to-calm — pure white + paper Card reads lit operations room, IA clay mark gives instant console reassurance. Scanning: Familiar, slight underwhelm — no placeholder feels colder than Register; demo `font-mono text-xs` on dashed `paper-warm` adds stutter. Typing: Mild tension — fully masked password, no reveal, no caps indicator; `Sign in → Signing in…` acknowledges but no spinner makes slow `apiFetch` feel frozen. Error valley: `bg-red-50` log line is harshest color on page, no next step, no Forgot — frustration/confusion. Success: Anticlimax — `nav('/')` with no `Signed in as … · org: …` confirmation; peak-end rule fails (peak is absence of red). Reassurance: Low — no lock, no HttpOnly note, no org-context hint for first org isolation step.

## Persona Red Flags

**Alex — Returning Platform Engineer (daily, 10×/day):** No `autoFocus` → extra tab every login; no reveal → blind retries on `Test1234!`; success `nav('/')` with no `?orgId` confirmation — must wait for Layout to know active org. Verdict: functional but friction-heavy; efficiency gap.

**Jordan — First-Time Joiner (invite, no account mental model):** `auth.invalid_credentials: ...` doesn't suggest "maybe register first" — loops; no reassurance "You're signing into InferenceAndTrain console — org-isolated" — Cold; Register helpers vs Login zero-context mismatch. Verdict: discoverable but cold, needs one human guidance line.

**Casey — Mobile / Security-Conscious (phone, password manager, 390px):** Masked with no reveal → typo on 36px `h-9` inputs (borderline 44px target); demo banner wraps on 320px inner and could be mistaken for error; no Forgot → no recovery on mobile. Verdict: stacks correctly as `max-w-sm` single column, but masking/help gaps hurt.

## Minor Observations
- Remove `border-zinc-200` overrides — use `border-[oklch(0.92_0.01_75)]` system border
- Unify radii: error `rounded` → `rounded-xl` to match inputs/button/demo (three radii on 384px card is noisy)
- Footer underline `decoration-[oklch(0.92_0.01_75)]` near-invisible — bump to `0.88_0.01_75`
- `Card p-8` (32px) vs DESIGN.md card `p: 24px` spec — `p-6` would match CardContent; works but drifts
- `h1 leading-none` + serif `text-lg` can clip descenders on Windows — `leading-tight` safer
- Native `required` bubbles not clay-ringed — acceptable but inconsistent with custom red-50 blocks
- `apiFetch` 500 vs 401 both surface as `code: message` — indistinguishable without status-aware copy

## Questions to Consider
- What if Login showed the next step — one `font-mono text-xs text-[oklch(0.50_0.02_55)]` line "Signed in as … · org … → Dashboard" turning invisible `nav('/')` into a legible state transition like `validating→available`?
- Does the demo banner belong on the form, or as a header `Demo` pill next to IA so the form is identical dev vs prod without 48px layout shift?
- If reveal toggle is the most common auth fix and detail routes already use `rounded-xl` icon buttons, why is consistency applied to cards but not inputs?
- Should PRODUCT trust be silent minimalism or one exact line — "HttpOnly cookie · org-isolated" in `text-xs` — the way `?orgId` is shown everywhere else?
