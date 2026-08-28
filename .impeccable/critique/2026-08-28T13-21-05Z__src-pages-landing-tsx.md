---
target: Landing page (src/pages/Landing.tsx)
total_score: 28
p0_count: 0
p1_count: 3
timestamp: 2026-08-28T13-21-05Z
slug: src-pages-landing-tsx
---
# Impeccable Critique — Landing page (`src/pages/Landing.tsx`)

⚠️ DEGRADED: single-context (sub-agent tool exposed but every spawn fails: region-blocked model `opencode-go/muse-spark-1.2-contributor` returns 403, and C: drive was at 0 bytes free). Assessments A and B run inline, sequentially, per the critique fallback.

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | State pills are the page's core strength; but the "Live" badge is static chrome and auth-hydration failures are invisible |
| 2 | Match System / Real World | 3 | Accurate domain language for engineers; bilingual mix (zh-CN `lang` + 模型有血缘 title + English copy + Chinese mock labels) breaks fluency |
| 3 | User Control and Freedom | 4 | Every action is a link; no traps, standard back/forward |
| 4 | Consistency and Standards | 3 | Strong system consistency (tokens, type trio); mock's tiny text and mixed languages diverge |
| 5 | Error Prevention | 3 | Few inputs; "API Docs" dumps raw YAML instead of rendered docs |
| 6 | Recognition Rather Than Recall | 3 | Clear labels; "API Docs" affordance is ambiguous (raw spec file) |
| 7 | Flexibility and Efficiency | 2 | No skip-to-content link; no accelerators; header CTAs duplicated |
| 8 | Aesthetic and Minimalist | 2 | Nested-card cascade (10 DOM hits) + 3-card template repetition dilutes the calm promise |
| 9 | Error Recovery | 3 | Nothing to recover from; invisible 500s on load are the gap |
| 10 | Help and Documentation | 2 | "API Docs" exists but serves `/openapi.yaml` raw; no docs index or FAQ |
| **Total** | | **28/40** | **Good** |

## Anti-Patterns Verdict

**Does this look AI-generated? No — but it reads as busy-by-default.**

**LLM assessment.** The paper-instrument identity survives: pure-white body, clay only on CTAs and the mock's active nav, sage only on liveness dots/badges, serif headings over sans body with mono for machine strings. That is a committed system, not a category reflex — an LLM-platform landing built on purple gradients or SaaS-cream would be the first-order tell, and this is neither. Second-order check: serif display + mono metadata edges toward the editorial lane, but it is anchored in a documented system (Source Serif 4 / Public Sans / JetBrains Mono, paper/clay/sage) and the mock is product imagery, not magazine affectation. The bans are mostly respected: no side-stripes, no gradient text, no glass (header blur is the sanctioned exception), no numbered scaffolds, no eyebrow-over-every-section (the hero pill is voice; the repeated clay mono labels on the three lifecycle cards are borderline). The two real failures: **nested cards** (cards inside cards, 10 instances — the ban says nested cards are always wrong) and **text overflow on mobile** (capability cards push 16px past the 390px viewport). Plus a near-identical 3-card grid in the lifecycle section — the exact "icon+heading+text repeated" template, saved only by different inner widgets.

**Deterministic scan.** In-page DOM detector (injected into the rendered page): **11 findings — `nested-cards` ×10, `line-length` ×1 (~103 chars/line, aim <80)**. CLI scan of the TSX source returns `[]` — a coverage limitation (regex mode cannot see Tailwind classes or DOM structure), not a clean bill. CLI scan of `src/index.css` returns 3 × `design-system-font` warnings for Public Sans / Source Serif 4 / JetBrains Mono — **false positives**: DESIGN.md's typography block declares exactly these three families; the detector's DESIGN.md parse misses the quoted family lists.

**Visual overlays.** detect.js injected successfully (headless Chrome) and logged the 11 findings to console; an overlay screenshot is saved at `.impeccable/critique/screens/landing-overlay.png`. No user-visible `[Human]` browser tab could be presented — the harness browser fails to launch on this machine (CDP attach timeout); evidence was collected via headless Chrome screenshots at `.impeccable/critique/screens/landing-desktop-full.png` and `landing-mobile.png`.

## Overall Impression

The page is on-system and on-voice — the only landing in this codebase that could pass as the product's own front door. The console mock is the right hero: for ML engineers, a faithful dashboard beats an abstract illustration. What it lacks is restraint in the stacking: nearly every block is a bordered white card, often containing more bordered boxes, and the two-column sections compress into a wall of equal-weight rectangles. The single biggest opportunity: replace the card-cascade with tonal layering (paper-warm blocks, hairline rules, no border on innermost boxes) so the one true card on the page is the console mock.

## What's Working

1. **The console mock as hero imagery.** It is real product vocabulary — org rail, `upload → detect → validate → ready` pills, `creating/provisioning/loading/ready`, `Ready → Streaming`, the dark terminal block. It demonstrates the product's core promise (observable states) instead of asserting it. Zero `<img>` is fine here: the mock is the imagery.
2. **Color discipline.** Clay appears only on CTAs and the mock's active nav; sage only on liveness indicators. The One Clay / Sage Confirms rules from DESIGN.md are honored — the rare saturated accents are exactly where they should be.
3. **Typographic system carried through.** Serif only in headings, mono only for machine strings (`/dashboard`, `llama-3-70b`, state pills, curl), sans for prose. The h1 clamp, `-0.02em` tracking, and `text-balance` are correct per the system.

## Priority Issues

### [P1] Mobile horizontal overflow in the capabilities section
- **What**: At 390px, the "Secure by design" and "GPU · Billing · Observability" cards render 390px wide at left:16 → right edge 406, 16px past the viewport. Measured in headless Chrome.
- **Why it matters**: Horizontal scroll jitter on the primary mobile conversion path; the page visibly "breaks" at the second fold.
- **Fix**: The cards are grid items with `min-width:auto` — the long unbreakable curl line (`-d '{"model": "my-deployment", "stream": true}'`, ~384px incl. padding) forces the track past 358px. Add `min-w-0` to the grid children and keep `overflow-x-auto` on the curl block so it scrolls internally; the GPU chip pills already fit.
- **Suggested command**: `/impeccable adapt`

### [P1] Bilingual incoherence
- **What**: `document.lang="zh-CN"`, title "InferenceAndTrain — 模型有血缘" ("models have lineage"), English body copy, and Chinese-only mock labels (总览 / 模型 / 部署 / 演练场).
- **Why it matters**: English visitors hit untranslated mock labels and a cryptic tab title; Chinese visitors get an English page with a Chinese title. Reads unmaintained — fatal for an enterprise trust pitch. Screen readers also use `lang` for pronunciation.
- **Fix**: Pick the primary audience: set `lang="en"` with an English title (e.g. "InferenceAndTrain — LLM Lifecycle Console"), or ship parallel Chinese copy. If bilingual is intentional (the console itself pairs CN+EN labels), do it visibly: `总览 Dashboard` in the mock, matching the console's own bilingual pattern.
- **Suggested command**: `/impeccable clarify`

### [P1] Failing auth calls on a public route + no favicon
- **What**: The Landing mounts `useAuth()`, which fires `/auth/me` (×2) and `/auth/session` (×2) through the proxy — all 500 in this environment (backend absent); `/favicon.ico` 404s. Confirmed in network capture.
- **Why it matters**: Every anonymous visitor triggers failing session calls and console noise; if the backend is slow, the landing can stall behind auth work it doesn't need. A 404 favicon is a polish failure on the most-visited page.
- **Fix**: Landing should read the auth store without triggering hydration (gate `refresh()` to the authenticated app), or swallow failures silently on public routes; add a real favicon.
- **Suggested command**: `/impeccable harden`

### [P2] Nested-card cascade + near-identical 3-card lifecycle grid
- **What**: 10 `nested-cards` detector hits — the mock nests 3–4 deep (window chrome → rail card → stat cards; window chrome → inner white blocks), and the lifecycle section repeats the same card template (clay mono label + serif title + prose + inner widget) three times.
- **Why it matters**: Equal-weight bordered boxes flatten hierarchy; the page's calm promise is undermined by its own container count. The lifecycle section is the "identical card grid" ban in practice.
- **Fix**: Use paper-warm tonal blocks and hairline rules instead of borders for secondary items; drop borders on innermost mock blocks. The lifecycle IS a sequence — Model → Deploy → Training is genuinely ordered information, so a single horizontal stage rail (numbers earned by the sequence) or a 3-column split with only the first card bordered would break the template.
- **Suggested command**: `/impeccable distill` then `/impeccable layout`

### [P2] "API Docs" opens raw `openapi.yaml`
- **What**: Both the hero outline button and the footer link open the 600-line YAML spec directly.
- **Why it matters**: The label promises docs; engineers get a raw file dump. Jordan abandons; Riley files it as sloppiness.
- **Fix**: Serve a rendered reference (Swagger UI/Redoc on a `/docs` route) or drop the affordance to a real docs page.
- **Suggested command**: `/impeccable clarify`

## Persona Red Flags

**Jordan (Confused First-Timer)**: Reads "One console for the full LLM loop" — then the mock labels switch to Chinese with no translation, and the tab title says "模型有血缘". "API Docs" leads to a wall of raw YAML. There is no "what is this" sentence beyond the positioning line — Jordan knows it's a console only if they already knew that. The primary action ("Enter console →") is clear and works; everything after the first click is a guess.

**Riley (Deliberate Stress Tester)**: The mock contradicts itself — "Inference Live / Streaming" and a green "Live" badge next to "Deployments 0 · Running" (the product's own scaled-to-zero story makes this plausible but the page never explains it). "Live" is static chrome, not a probe. "Trusted by teams shipping to production" is unverifiable. The 500s in the network tab prove the page makes failing calls on load. The curl example is accurate to the product — good. `/openapi.yaml` raw is a gap, not a feature.

**Casey (Distracted Mobile User)**: Horizontal overflow jitter at 390px in the capabilities section. Header buttons are `h-8` (32px) — below the 44px touch target. The hero stacks correctly (CTA before the mock — good), but the mock becomes a long nested-card column that scrolls forever before the lifecycle content.

## Minor Observations

- `line-length` finding (~103 chars): at least one prose line renders past the 80-char target (likely the "Secure by design" or final-CTA paragraph) — trim or widen.
- "Enter console" appears in hero + final CTA; "Create account" in header + final CTA; "API Docs" in hero + footer. Repetition is standard landing rhythm, but the final CTA's "Create account" is redundant next to "Enter console".
- Footer underline uses the border color (`decoration-[oklch(0.92_0.01_75)]`) — low-contrast link affordance; hover darkens.
- `Source Serif 4` weight 400 is never loaded (only 600/700) — correct, the page only uses 700.
- The mono "MODEL / DEPLOY / TRAINING" labels on all three lifecycle cards are one step away from the banned eyebrow pattern; keep at most one.

## Questions to Consider

- What if the lifecycle section dropped its card borders entirely and became a single instrument rail — the one place where the "one path" claim could be shown literally as a path?
- Does the hero mock deserve to be the page's only true card, with everything else tonally layered beneath it?
- Would the page read more trustworthy with one concrete proof point (a real state machine trace, an actual metric) instead of "trusted by teams shipping to production"?
- If the product is bilingual by design, why is only the mock in Chinese — and is that the story the landing should tell at all?
