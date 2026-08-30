---
last-verified: 2026-08-30
verified-against: f61c179fa31a3e3d87cbd6ce07fadb6cf9f0bc39
agent-audience: constraint
---

---
name: "InferenceAndTrain Console"
description: "LLM lifecycle console — upload · detect · size · deploy · infer · train — paper-blueprint + enterprise terminal"
colors:
  # Light paper (canonical OKLCH; enterprise hex kept verbatim)
  background: "oklch(1 0 0)"
  foreground: "oklch(0.17 0.005 250)"
  ink: "oklch(0.17 0.005 250)"
  ink-muted: "oklch(0.48 0.005 250)"
  ink-subtle: "oklch(0.42 0.015 55)"
  card: "oklch(1 0 0)"
  muted: "oklch(0.97 0.003 250)"
  border: "oklch(0.86 0.005 250)"
  line-strong: "oklch(0.80 0.005 250)"
  surface-sunken: "oklch(0.97 0.003 250)"
  primary: "oklch(0.17 0.005 250)"
  ring: "oklch(0.55 0.18 145)"
  sage: "oklch(0.52 0.19 145)"
  venom: "oklch(0.52 0.19 145)"
  goat: "oklch(0.48 0.24 276)"
  surface-blueprint: "oklch(1 0 0)"
  surface-terminal: "oklch(0.16 0.02 260)"
  # Enterprise black (landing + app shell) — hex is canonical
  enterprise-bg: "#000000"
  enterprise-surface: "#111113"
  enterprise-raised: "#0a0a0a"
  enterprise-terminal: "#11112b"
  enterprise-border: "#222225"
  enterprise-border-strong: "#2a2a2e"
  enterprise-text: "#FAFAFA"
  enterprise-muted: "#A1A1AA"
  enterprise-subtle: "#71717a"
  enterprise-dim: "#3f3f46"
  enterprise-indigo: "#6366F1"
  enterprise-indigo-strong: "#4338CA"
  enterprise-success: "#22c55e"
  destructive: "oklch(0.62 0.19 25)"
typography:
  display:
    fontFamily: "\"Source Serif 4\", \"Noto Serif SC\", Songti SC, serif"
    fontSize: "clamp(1.875rem, 4vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "\"Source Serif 4\", \"Noto Serif SC\", Songti SC, serif"
    fontSize: "1.625rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "\"Source Serif 4\", \"Noto Serif SC\", Songti SC, serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.01em"
  body:
    fontFamily: "\"Public Sans\", \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", \"Noto Sans SC\", system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "\"JetBrains Mono\", \"SF Mono\", monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.02em"
  mono:
    fontFamily: "\"JetBrains Mono\", \"SF Mono\", monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  control: "8px"
  card: "16px"
  row: "12px"
  pill: "9999px"
  DEFAULT: "10px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "100px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.card}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.enterprise-indigo}"
    textColor: "#FFFFFF"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.card}"
    padding: "24px"
  input:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  badge:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  nav-pill:
    backgroundColor: "transparent"
    textColor: "{colors.enterprise-muted}"
    rounded: "0px"
    padding: "0 12px"
    height: "28px"
---

# Design System: InferenceAndTrain Console

## 1. Overview

**Creative North Star: "The Blueprint Drafting Table with a Terminal Live on Top"**

This system is two surfaces stitched by one discipline. The app console is paper-white (`oklch(1 0 0)`) with hairline blueprint grid (`0 86 005 250`) — ink-on-paper, archive-serious, every state counted (9 deployment states, 10 training states, envelope `code:message` shown verbatim). The landing and app shell are enterprise-black (`#000 / #111113`) with indigo signal (`#6366F1`) and terminal blocks (`#11112b`) — command-code proof, `curl → SHA256 → sse → billing` as narrative.

Typography carries the split: serif (`Source Serif 4 + Noto Serif SC`) only for titles and emphasis — never UI chrome. Sans (`Public Sans + PingFang SC`) carries every body, label, and navigation. Mono (`JetBrains Mono`) is the system voice: `// detect · 14 families`, `model: deployment.name`, `Retry-After`, org `CopyableId`. Density is earned: dashboards are dense tables and status grids; landing is airy with `section-gap:100px` and rhythm bands.

What this system rejects is explicit in code, not taste: the SaaS cream body (`oklch L 0.84-0.97, C<0.06, hue 40-100` warm wash), identical `icon+heading+text` card grids, hero-metric big-number blocks, gradient text, side-stripe `border-left >1px` accents, glassmorphism, tiny uppercase eyebrow on every section, and numbered `01/02/03` markers where order doesn't carry information. Motion is tiered and reduced-respectful; color is OKLCH-semantic, never Tailwind defaults (`zinc-* / emerald-* / gray-*` forbidden by `check:tokens`).

**Key Characteristics:**
- Paper-white + enterprise-black duotone; indigo is the sole saturated carrier (Restrained strategy, ≤10% surface).
- Serum-sharp hairlines + blueprint grid on white; `shadow-paper` (4–16px, 0.04) in light, hairline border + luminance in dark.
- Serif-for-title / sans-for-body / mono-for-system; one scale, tighter ratio (1.125–1.2), fixed `rem`, not fluid.
- State is the interface: `stateBadge()` owns all terminal color; sampling via `JsonViewer`, not `JSON.stringify`.
- Motion conveys state (route enter, list stagger, status crossfade) at `150/220/360ms`; `prefers-reduced-motion` collapses to `0.01ms` / `auto`.

## 2. Colors

Restrained duotone: neutrals carry 90% of surface; indigo `#6366F1` (and sage `oklch(0.52 0.19 145)` on paper) carry state and primary action only. All values via `src/index.css` vars → `tailwind.config.js`; `check:tokens` guards drift (baseline `.token-baseline.json`).

### Primary
- **Enterprise Indigo** (`#6366F1` / `var(--enterprise-indigo)`, strong `#4338CA`): Primary action, current selection, focus ring (`focus-visible:ring-[#6366F1]`), route progress bar, landing rhythm accent. Used on ≤10% of any screen; its rarity is the point.
- **Clay Ink** (`oklch(0.17 0.005 250)` light → `oklch(0.58 0.14 35)` dark / `var(--clay)` / `var(--primary)`): Paper primary action (buttons, filled states) when not on enterprise black. On `bg-[#000]` the indigo takes over; clay stays on paper surfaces.

### Secondary
- **Sage** (`oklch(0.52 0.19 145)` / `var(--sage)` / `var(--accent)` / `var(--venom)`): Secondary accent on paper surfaces, subtle success-adjacent signal, `ring` (`oklch(0.55 0.18 145)`). Never pairs with indigo as co-primary; one carrier at a time.

### Tertiary
- **Goat** (`oklch(0.48 0.24 276)` / `var(--goat)`): Tertiary data/category hue (charts, third signal). Used sparingly; documented in `StatusDistributionChart` / `TimeSeriesChart` rather than as a global fill.

### Neutral
- **Paper White** (`oklch(1 0 0)` / `var(--background)` / `var(--surface)` / `var(--surface-blueprint)`): App body on light. Pure white, not cream; `color-scheme: light` with explicit `dark` counterpart.
- **Paper Ink** (`oklch(0.17 0.005 250)` / `var(--foreground)` / `var(--ink)`): Body text on paper. Meets ≥4.5:1 against white; headings use same ink at heavier weight, not a separate "title color".
- **Muted Ink** (`oklch(0.48 0.005 250)` / `var(--muted-foreground)` / `var(--ink-muted)`): Secondary text, aux labels (`fontSize.aux 0.8125rem`). Lightened toward paper ink end if contrast is close — never muted gray for elegance.
- **Subtle Ink** (`oklch(0.42 0.015 55)` light / `0.68 0.015 55` dark / `var(--ink-subtle)`): Tertiary captions; still ≥4.5:1 against its background (darkened on colored cards, not washed-out gray).
- **Hairline** (`oklch(0.86 0.005 250)` / `var(--border)` / `var(--line)` / `var(--border-blueprint)`): Borders, dividers, blueprint grid (`1px #e6e6eb` on white). `line-strong 0.80 005 250` for emphasis, `line-emphasis 0.82 005 250` for table rules.
- **Sunken** (`oklch(0.97 0.003 250)` / `var(--surface-sunken)` / `var(--secondary)` / `var(--muted)`): Sunken wells, secondary surfaces (cards-on-paper, code wells on landing).
- **Enterprise Black** (`#000000` / `var(--enterprise-bg)`): Landing body + app `Layout` shell. All enterprise text renders against it.
- **Enterprise Surface** (`#111113` / `var(--enterprise-surface)`): Cards / panels on black. `raised #0a0a0a`, `terminal #11112b` for code blocks.
- **Enterprise Border** (`#222225` / `var(--enterprise-border)`): Hairlines on black (`border-strong #2a2a2e`, `subtle #1a1a1e`). The `1px #222225` rhythm band rules carry this.
- **Enterprise Text Ramp** (`#FAFAFA` text → `#A1A1AA` muted → `#71717a` subtle → `#3f3f46` dim): Maps `foreground → muted-foreground → ink-subtle` onto black. Never use `zinc-*` Tailwind ramps; these four values are the only gray on black.
- **Destructive** (`oklch(0.62 0.19 25)` / `var(--destructive)`): Error states, `failed` deployment, `NON_RECOVERABLE_FAILURE`. Paired with `card` foreground; never as a large fill.

### Named Rules
**The One Signal Rule.** One saturated hue carries primary action per surface: indigo on black, clay on paper. Its absence is the design. If a screen needs two accents, the second is a neutral luminance step, not a second hue.
**The OKLCH-Only Rule.** No `oklch(` outside `src/index.css`; no Tailwind default color (`zinc-* / emerald-* / amber-* / slate-*/ gray-*`) in `src/`; state color only via `stateBadge()`/`badge.tsx` (`check:tokens` guards: `oklch:0 tailwind:0 bareRounded:0`).

## 3. Typography

**Display/Heading Font:** `Source Serif 4` + `Noto Serif SC` (Songti SC fallback), variable 400–700, `swap`, unicode-range latin + 326-char中文子集 (58KB vs 15MB full).
**Body/UI Font:** `Public Sans` + `PingFang SC / Hiragino Sans GB / Microsoft YaHei / Noto Sans SC` (system-ui fallback), variable 400–700, `swap`, 46KB subset.
**Label/Mono Font:** `JetBrains Mono` + `SF Mono` monospace, 400–500, `swap`, 31KB.

**Character:** Serif is editorial restraint — used only for page titles and emphatic narrative, giving the blueprint surface its archival authority. Sans is the workhorse for every interactive surface, tight tracked (`-0.02em` on headings, `0.02em` on aux), optimized with `ss01` and `optimizeLegibility`. Mono is the system's truth voice: every `// comment`, `curl`, `modelId`, `Retry-After`, and `deployment.name` cue is mono, enforcing that machine-readable state is typographically distinct from human prose.

### Hierarchy
- **Display / h1** (700, `clamp(1.875rem,4vw,2.5rem)`, 1.1, -0.02em, serif): Page hero only (Landing headline, empty-state hero). `text-wrap: balance`; ceiling ≤6rem; floor letter-spacing ≥-0.04em.
- **Headline / h2** (700, `1.625rem`, 1.2, -0.02em, serif): Section titles (Dashboard modules, Model detail headings).
- **Title / h3** (700, `1.25rem`, 1, -0.01em, serif): Card titles, blueprint cell headers, `NumberedRow` labels.
- **Body** (400, `0.9375rem`, 1.6, sans): Running prose, table cells, form help. Max `65–75ch`; data-dense panels may exceed.
- **Aux / Label** (500, `0.8125rem`, 1.4, `0.02em`, sans): Meta, captions, muted subtext, `Pill` internals.
- **Mono** (400, `0.8125rem`, 1.5, mono): `// mono` annotations, `CopyableId`, `JsonViewer`/`TerminalCard`, landing code tabs (`TABS` term/code), `CommandPalette` entries, nav pills (`pillLinkBase h-7 text-xs tracking-tight`).

### Named Rules
**The Serif-on-Title Rule.** Serif appears on `h1–h3` and emphatic quotes only; every button, input, nav pill, table head, and badge is sans or mono. No display font in UI labels.
**The Mono-Means-Machine Rule.** If the string is machine-produced or copy-pasted (id, curl, sha256, error code, `model` field, SSE `data:`), it is `font-mono`. Human prose is never mono.

## 4. Elevation

System is paper-flat by default with hairline + luminance, not shadow depth. Light uses diffuse shadows only as ambient lift; dark uses borders + subtle outer glow because shadows vanish on black.

### Shadow Vocabulary
- **Paper** (`0 4px 16px oklch(0 0 0 / 0.04)` / `var(--shadow-paper)`): Resting card on white (Dashboard `BlueprintShell` cells, `PricingRow`, `ListRow`). Light-only.
- **Paper Large** (`0 8px 24px oklch(0 0 0 / 0.04)` / `var(--shadow-paper-lg)`): Elevated panel, popover, `ConfirmDialog` on white.
- **Clay Glow** (`0 2px 8px oklch(0.58 0.14 35 / 0.25)` / `var(--shadow-clay-glow)`): Accent element lift (primary CTA resting). Subtle, not a neon glow.
- **Dark Border Elevation** (`0 0 0 1px oklch(0.30 0.012 75 / 0.9), 0 1px 2px oklch(0 0 0 / 0.35)` / `shadow-paper` in `.dark`): Cards on black rely on `1px border` + luminance step (`#111113` on `#000`), not shadow. Dark `shadow-paper-lg` adds `0 4px 16px oklch(0 0 0 /0.45)` outer darkness only.
- **Blueprint Hairline** (`var(--border-blueprint)` 1px on `var(--surface-blueprint)`): Grid and cell rules — not a shadow, but the primary depth cue on paper surfaces.

### Named Rules
**The Flat-by-Default Rule.** Surfaces are flat at rest; depth is hairline or one luminance step. Shadow appears only as response to state (hover, focus, elevated modal) and never on enterprise-black where it is invisible — there, use border.

## 5. Components

Product-UI vocabulary: one family of shape, one focus treatment, one nav pattern, reused across all 15 routes. Every interactive component carries `default · hover · focus · active · disabled · loading · error` or is documented as not needing one (e.g. `Badge` has no active).

### Buttons
- **Shape:** `rounded-control 8px` (`rounded-pill 9999px` only for `AnnouncementPill`-style pills; `DEFAULT 10px` is the Tailwind default but components prefer `control/card/row/pill`). Never bare `rounded` (4px).
- **Primary:** `bg-primary text-primary-foreground` on paper, `bg-[#6366F1]` indigo on black shell; `h-7 rail / h-9 form` scale, `font-mono text-xs font-medium tracking-tight`, `motion-transition-fast` (color+bg+border+opacity+transform, 150ms `ease-default`). Padding `px-3 (rail) / px-4 (form)`.
- **Hover / Focus:** Hover shifts `bg-clay → enterprise-indigo` or tonal step; **focus-visible is always `2px solid var(--ring) ring-offset 2 pillLinkBase` — never a shadow-only focus.** Dark toggles ring offsets to `#000`.
- **Secondary / Ghost:** `border border-line bg-transparent text-ink` + `hover:bg-surface-sunken`; `ghost` is `hover:bg-surface-sunken` with no border. Disabled uses `opacity 0.5 + pointer-events none`, never a heavy color.
- **IconButton:** `size-8 rounded-control`, `hover:bg-surface-sunken`, `focus-visible:ring-2`.

### Chips / Badges
- **Style:** `Badge` via `stateBadge()` + `badge.tsx` — sole owner of state color (terminal palette). `rounded-pill`, `font-mono text-xs`, `px-2 py-0.5`, with optional `dot` glyph. `AnnouncementPill` is `rounded-pill bg-surface-sunken border-line` indented pill, not a generic chip.
- **State:** Colors map to deployment/training lifecycle (`creating|provisioning|loading|ready|idle|scaling_down|scaled_to_zero|cold_starting|failed`, `queued|running|checkpointing|completed|cancelling|cancelled|failed`). No ad-hoc hue invention.

### Cards / Containers
- **Corner Style:** `rounded-card 16px` for standalone cards (`BlueprintShell`, `TerminalCard`), `rounded-row 12px` for list rows, `rounded-control 8px` for nested wells.
- **Background:** `bg-card` (`oklch(1 0 0)`) on paper; `bg-[#111113]` / `bg-[#0a0a0a]` on black. Avoid nesting cards — choose wells or dividers.
- **Shadow Strategy:** `shadow-paper` on paper cards; border-only on black (`border-[#222225]`). See §4.
- **Border:** `border border-line` (paper) / `border border-[#222225]` (black, `strong #2a2a2e` for emphasis). Hairline, never `border-left >1px` accent stripe.
- **Internal Padding:** `p-6` card, `px-3 py-2` row, `p-4` terminal. Never tighter than `8px`.

### Inputs / Fields
- **Style:** `Input` (`ui/input.tsx`) — `h-9 rounded-control border border-input bg-card px-3 py-2 text-[0.9375rem]`, placeholder `text-ink-muted` still ≥4.5:1.
- **Focus:** `focus-visible:ring-2 ring-ring ring-offset-background` with `border-ring` shift; no glow, no shadow-only focus.
- **Error / Disabled:** Error shows per-page `code:message` + Retry CTA beneath field (`InlineError` pattern, not an exported component) + `aria-invalid:border-destructive`; disabled `opacity-50 pointer-events-none + muted` background. Raw JSON never in JSX — use `JsonViewer` + `unwrap` helpers.

### Navigation
- **Shell:** `Layout.tsx` — full-screen `bg-[#000] text-[#FAFAFA]`, header `h-14 border-b border-[#222225]`, rail `w-[220px] border-r border-[#222225]` (desktop), bottom `fixed border-t` (mobile: first 5 primary + More drawer). No floating nav, no glass.
- **Style:** `pillLinkBase` / `pillRailBase` — `inline-flex h-7/8 border border-transparent px-3 font-mono text-xs font-medium tracking-tight motion-transition-fast`. Default `text-enterprise-muted`; hover `text-enterprise-text + bg-[#1a1a1e] border-[#222225]`; **active** `bg-[#1a1a1e] text-enterprise-text border-[#2a2a2e]` (tonal + border, not hue flood). Focus ring `2px #6366F1 offset #000`.
- **Mobile:** Primary 5 + `MoreHorizontal` overflow drawer; org switcher in header with `CopyableId`; `HealthProbe` dot (30s `GET /ready`) in header; `ThemeToggle` (system/dark/light) and `CommandPalette` (`Cmd+K`) as header affordances.

### Signature Components
- **BlueprintShell / BlueprintGrid:** Paper dashboard framing — `bg-surface-blueprint` + `border-blueprint` hairline grid, `grid-reveal clip-path inset` entrance (0.6s `ease-enter`). Cells carry numbered mono labels.
- **TerminalCard:** Black card on paper or on black — `bg-surface-terminal #11112b` / `bg-[#111113]` with `font-mono`, `rounded-card`, scan-dot (`landing-scan-x 2s linear`) and `data-bar` stream as ambient detail — not decoration, liveness indicator. `pre` inside scrolls `overflow-x:auto; max-width:100%`.
- **CornerMarker:** Absolute `8px` L-borders at card corners (`landing-corner w-2 h-2 border-color rgba(99,102,241,0.85) corner-pulse`) — blueprint registration marks.
- **NumberedRow:** `mono n + title + desc + mono comment`, used in Landing `FEATURES` and `TRAIN_TABS`. Numbers earned (process order), never eyebrow scaffolding.
- **HealthProbe:** Header liveness dot polling `GET /ready` every 30s via TanStack Query `refetchInterval: 30000` (HealthProbe.tsx); states `ok|checking|down` with `motion-status` crossfade.

## 6. Do's and Don'ts

Carries every anti-reference from PRODUCT.md into enforceable visual guardrails.

### Do:
- **Do** use OKLCH semantic tokens (`text-ink`, `border-line`, `bg-surface`, `bg-clay`, `text-sage`) and enterprise hex only; reference `var(--…)` in CSS, never hard-coded `oklch(` in components (guarded `oklch:0`).
- **Do** show state as text + badge: `"503 cold_start · Retry-After 5s"`, `"429 TOKEN_RATE_LIMITED"`, `stateBadge()` label — never color alone.
- **Do** keep surfaces flat with hairlines; add shadow only on hover/modal, and on black use border + luminance step instead of shadow.
- **Do** keep headings `text-wrap: balance` and cap `65–75ch` on prose; `pre`/terminal `overflow-x:auto` at all breakpoints — **test headline overflow at every breakpoint; if `clamp(max)` overflows, reduce or rewrite.**
- **Do** animate only `transform` + `opacity` (with `will-change`), tiered `150/220/360ms` (`ease-default cubic-bezier(0.25,0.1,0.25,1) / ease-enter 0.16,1,0.3,1 / ease-exit 0.4,0,1,1`), staggered `50ms` lists; gate behind `prefers-reduced-motion` (`0.01ms`).
- **Do** vary spacing for rhythm — `section-gap:100px` between landing bands, dense `gap-3` inside cards, airy `py-16` between app sections.
- **Do** reuse primitives: `cn()` is opaque `filter(Boolean).join(' ')`, no `clsx`/`tw-merge`; `JsonViewer`/`CopyableId` + `unwrap` for backend payloads, never `JSON.stringify` in JSX.
- **Do** mirror 22-proxy-prefix table in `vite.config.ts` + `nginx.conf` (`proxy_buffering off`, `proxy_cache off`, `try_files $uri /index.html`) when adding routes; keep `build:manualChunks.vendor` for React/Query/Zustand.

### Don't:
- **Don't** use warm-cream body backgrounds (`oklch L 0.84-0.97, C<0.06, hue 40-100`, names like `--paper/--cream/--sand/--bone/--linen`); body is `oklch(1 0 0)` white on light and `#000` on black — warmth is carried by typography/imagery, not global tint.
- **Don't** use Tailwind default colors (`zinc-*`, `emerald-*`, `amber-*`, `red-*`, `blue-*`, `slate-*`, `gray-*`) in `src/`; state color only via `stateBadge()`/`badge.tsx` (guarded `tailwind:0`).
- **Don't** use bare `rounded` (4px) — use `rounded-control 8px / card 16px / row 12px / pill 9999px / md 12px / lg 16px / xl 24px` (guarded `bareRounded:0`).
- **Don't** use `border-left` or `border-right >1px` as a colored accent on cards/alerts/callouts — use full borders, background tints, leading numbers/icons, or nothing.
- **Don't** use `background-clip:text` with a gradient — decorative, never meaningful; use a single solid weight/size for emphasis.
- **Don't** default to glassmorphism (blur + glass cards) — rare and purposeful, or nothing.
- **Don't** ship hero-metric templates (big number + small label + gradient accent) or identical `icon+heading+text` card grids endlessly — vary topology (stacked / side-by-side / asymmetric) and use tables/lists where data wants them.
- **Don't** add a tiny uppercase tracked eyebrow above every section — one deliberate kicker as a brand system is voice; an eyebrow on every section is AI grammar. Same for numbered `01/02/03` markers — only where order carries information (the 5-step `推流` is a real sequence).
- **Don't** mix auth surfaces — `apiFetch` (`credentials:"include"` cookie, all `/auth,/orgs,/models…`) vs `gatewayFetch` (`Bearer sk-*`, `credentials:"omit"`, `model=deployment.name` not id) are distinct in UI and code; never `fetch` bare, never hardcode `orgId`.
- **Don't** duplicate envelope peeling — extend `peelEnvelope`/`peelArray`/`peelPaginated`/`peelOne` in `src/lib/transport.ts` and `peelToCanonical` in `src/lib/api.ts`, not per-callsite branching.
- **Don't** animate layout properties (`width/height/top/left`) unless truly needed; use `transform`/`opacity` only; never without a `prefers-reduced-motion` crossfade/instant fallback.
- **Don't** gate content visibility on a class-triggered transition — reveals must enhance an already-visible default; transitions pause on hidden tabs/headless renders and the section ships blank.
- **Don't** invent standard affordances — keep buttons, selects, modals, scrollbars native; `ThemeToggle`, `CommandPalette`, and `Layout` rail/drawer follow platform conventions, not flavor.
