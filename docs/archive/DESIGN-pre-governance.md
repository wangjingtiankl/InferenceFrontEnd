---
doc-type: archive
status: point-in-time — pre-Phase-3 governance original
archived-from: DESIGN.md
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
---


---
name: "Togence Console"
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
  enterprise-raised: "#18181c"
  enterprise-terminal: "#11112b"
  enterprise-border: "#222225"
  enterprise-border-strong: "#2a2a2e"
  enterprise-border-subtle: "#1a1a1e"
  enterprise-text: "#FAFAFA"
  enterprise-muted: "#A1A1AA"
  enterprise-subtle: "#8A8A93"
  enterprise-dim: "#5a5a63"
  enterprise-indigo: "#4F46E5"
  enterprise-indigo-ink: "#818CF8"
  enterprise-indigo-solid: "#4F46E5"
  enterprise-indigo-strong: "#4338CA"
  enterprise-on-accent: "#FFFFFF"
  enterprise-success: "#22c55e"
  enterprise-success-ink: "#22c55e"
  enterprise-success-solid: "#15803d"
  enterprise-warning: "#f59e0b"
  enterprise-warning-ink: "#f59e0b"
  enterprise-warning-solid: "#b45309"
  enterprise-danger: "#ef4444"
  enterprise-danger-ink: "#f87171"
  enterprise-danger-solid: "#dc2626"
  enterprise-danger-strong: "#b91c1c"
  enterprise-inverse-bg: "#FAFAFA"
  enterprise-inverse-text: "#000000"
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
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "\"JetBrains Mono\", \"SF Mono\", \"Microsoft YaHei\", monospace"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.02em"
  mono:
    fontFamily: "\"JetBrains Mono\", \"SF Mono\", \"Microsoft YaHei\", monospace"
    fontSize: "0.875rem"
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
    backgroundColor: "{colors.enterprise-indigo}"
    textColor: "#FFFFFF"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.enterprise-indigo} / 0.9"
    textColor: "#FFFFFF"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.enterprise-muted}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
  card:
    backgroundColor: "{colors.enterprise-surface}"
    textColor: "{colors.enterprise-text}"
    rounded: "0px"
    padding: "16-24px"
  input:
    backgroundColor: "{colors.enterprise-surface}"
    textColor: "{colors.enterprise-text}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "40px"
  badge:
    backgroundColor: "stateBadge()"
    textColor: "stateBadge()"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  nav-pill:
    backgroundColor: "transparent"
    textColor: "{colors.enterprise-muted}"
    rounded: "0px"
    padding: "0 12px"
    height: "40px"
---

# Design System: Togence Console

> The token block above is the machine-readable surface the `.impeccable` toolchain reads (it generates `.impeccable/design.json`, whose `colorMeta.canonical`/`tonalRamp` values come from it), **and** it mirrors the enterprise ramp of `src/index.css`. Two consequences: don't hand-edit a value here — change `src/index.css` and mirror the block (and `pnpm check:design-tokens` fails the push when the two drift); and the prose below should name *roles*, not re-quote numbers, because every extra copy of a value is another place that can go stale (measured 2026-09-30: 25 of the 26 hex literals this file quoted also live in `index.css`, and the one that didn't — a light-theme terminal tint — was wrong).

## 1. Overview

**Creative North Star: "The Blueprint Drafting Table with a Terminal Live on Top"**

This system is one enterprise-token surface stitched by one discipline. Console and landing share the `enterprise-*` ramp — black surfaces, hairline borders, indigo as sole saturated signal, terminal blocks held dark even in the light theme — with `.light` remapping the same token names (values: §2 “Neutral — enterprise ramp”); login/register follow the same ramp (`AuthSplitLayout` split shell, card themes like any console surface). The Paper×Clay×Sage palette (`--ink`/`--clay`/`--sage`/`--surface` and the shadcn `primary`/`card`/`muted` aliases) remains registered in `src/index.css` → `tailwind.config.js` but has no `src/` consumers — every component speaks `enterprise-*`. Every state is counted (10 deployment states, 10 training states, envelope `code:message` shown verbatim); `curl → SHA256 → sse → billing` carries the landing narrative.

Typography carries the split: serif (`Source Serif 4 + Noto Serif SC`) only for titles and emphasis — never UI chrome, and on `zh` only for the landing hero `h1` (§3 “zh resolution”). Sans (`Public Sans + PingFang SC`) carries every body, label, and navigation. Mono (`JetBrains Mono`) is the system voice: `// detect · 14 families`, `model: deployment.name`, `Retry-After`, org `CopyableId`. Density is earned: dashboards are dense tables and status grids; landing is airy with `section-gap:100px` and rhythm bands.

What this system rejects is explicit in code, not taste: the SaaS cream body (`oklch L 0.84-0.97, C<0.06, hue 40-100` warm wash), identical `icon+heading+text` card grids, hero-metric big-number blocks, gradient text, side-stripe `border-left >1px` accents, glassmorphism, tiny uppercase eyebrow on every section, and numbered `01/02/03` markers where order doesn't carry information. Motion is tiered and reduced-respectful; color is OKLCH-semantic, never Tailwind defaults (`zinc-* / emerald-* / gray-*` forbidden by `check:tokens`).

**Key Characteristics:**
- One enterprise ramp on both surfaces; indigo is the sole saturated carrier (Restrained strategy, ≤10% surface).
- Serum-sharp `border-enterprise-border` hairlines + `BlueprintGrid` `gap-px` cell rules; depth is luminance steps (`#000 → #111113 → #18181c`), shadow near-absent.
- Serif-for-title (zh resolves it to sans except the landing hero `h1`) / sans-for-body / mono-for-system; one scale, tighter ratio (1.125–1.2), fixed `rem`, not fluid.
- State is the interface: `stateBadge()` owns all terminal color; sampling via `JsonViewer`, not `JSON.stringify`.
- Motion conveys state (route enter, list stagger, status crossfade) at `150/220/360ms`; `prefers-reduced-motion` collapses to `0.01ms` / `auto`.

## 2. Colors

Restrained: the enterprise neutral ramp carries ~all surface; indigo is the sole saturated carrier for primary action and focus — split into AA roles (`-ink` text, `-solid` `#4F46E5` fill, `#4F46E5` base hue for rings). All values via `src/index.css` vars → `tailwind.config.js`; `check:tokens` guards drift (baseline `.token-baseline.json`). The Paper×Clay×Sage + shadcn token block (`--ink`/`--clay`/`--sage`/`--goat`/`--venom`/`--surface*`/`--primary`/`--card`/`--muted`) is still registered in `index.css`/`tailwind.config.js` but has zero `src/` consumers — live components use `enterprise-*` classes only.

### Primary
- **Enterprise Indigo** (role split since the AA pass — `bg-`/`border-enterprise-indigo` → `-solid` `#4F46E5`, `text-enterprise-indigo` → `-ink` `#818CF8` dark / `#4f46e5` light, `ring-enterprise-indigo` → base hue `#4F46E5` (the base hue is theme-invariant — only `-ink` splits dark/light), strong `#4338CA`, text on fills `text-enterprise-on-accent` `#fff`): Primary action, active nav pill fill, focus ring (`focus-visible:ring-enterprise-indigo`), landing rhythm accent. Used on ≤10% of any screen; its rarity is the point.

### Registered palette (no current `src/` consumers)
Clay / Sage / Goat / Venom and the shadcn `--primary`/`--card`/`--muted` aliases stay defined in `src/index.css` → `tailwind.config.js` with zero consumers in `src/` (verified 2026-09-30 — `--ring` is likewise defined while focus uses `ring-enterprise-indigo`). Don't revive them on a new surface; the ledger itself is the CSS file, not this doc.

### Neutral — enterprise ramp (live)
Exact numbers live in two places only: **`src/index.css` is the ledger**, and the token block at the top of this file is its curated enterprise-ramp mirror — `pnpm check:design-tokens` fails the push when a mirrored value drifts from the ledger. Roles on black: **Black** `--enterprise-bg` is the body; **Surface** (with `raised`, `terminal`) carries cards/panels/inputs and code blocks; **Border** (+`strong`/`subtle`) carries every hairline, including the `1px` rhythm band and `BlueprintGrid` `gap-px` rules; the **Text ramp** text→muted→subtle→dim is the only gray ramp (never `zinc-*` Tailwind ramps); **Inverse** `--enterprise-inverse-bg`/`-text` is for counter-fill marks (logo, skip-link); **Destructive** `--enterprise-danger` (with the legacy `--destructive` oklch alias) is for error states, `failed` deployments and `NON_RECOVERABLE_FAILURE` — never a large fill.

`.light` remaps the same token names: bg `#fafafa`, surface `#ffffff`, raised `#f4f4f5`, border `#e2e2e6`/`#cfcfd6`/`#ececef`, text ramp `#17171b`→`#55555f`→`#70707a`→`#c6c6cf`, indigo `#4f46e5`. **`--enterprise-terminal` deliberately stays `#11112b` in every theme** — code panels keep a dark base (the `index.css` “代码块暗色基底” precedent), so do not “fix” it to a pale gray.

### Named Rules
**The One Signal Rule.** Indigo is the sole saturated carrier on the enterprise surface. Its absence elsewhere is the design. If a screen needs two accents, the second is a neutral luminance step, not a second hue.
**The OKLCH-Only Rule.** No `oklch(` outside `src/index.css`; no Tailwind default color (`zinc-* / emerald-* / amber-* / slate-*/ gray-*`) in `src/`; state color only via `stateBadge()`/`badge.tsx` (`check:tokens` guards: `oklch:0 tailwind:0 bareRounded:0`).

## 3. Typography

**Display/Heading Font:** `Source Serif 4` + `Noto Serif SC` (Songti SC fallback), `swap`, unicode-range latin + CJK. `Noto Serif SC` ships four declared weights (400/500/600/700) that all point at one `public/fonts/noto-serif-sc-subset.woff2` — 331 codepoints, 324 Han glyphs (61KB vs 15MB per full weight; 2026-10-18 随落地页新 h1 补 带 剩 下 我 们 五字重出，其余 326 字形逐字未变), so a request above 700 silently clamps to the 700 face, and any Han char outside the subset falls back per-character.
**Body/UI Font:** `Public Sans` + `PingFang SC / Hiragino Sans GB / Microsoft YaHei / Noto Sans SC` (system-ui fallback), variable 400–700, `swap`, 46KB subset.
**Label/Mono Font:** `JetBrains Mono` + `SF Mono` / `Microsoft YaHei` monospace, 400–500, `swap`, 31KB.

**Character:** Serif is editorial restraint — used only for page titles and emphatic narrative, giving the blueprint surface its archival authority. Sans is the workhorse for every interactive surface, tight tracked (`-0.02em` on headings, `0.02em` on aux), optimized with `ss01` and `optimizeLegibility`. Mono is the system's truth voice: every `// comment`, `curl`, `modelId`, `Retry-After`, and `deployment.name` cue is mono, enforcing that machine-readable state is typographically distinct from human prose.

### Hierarchy
- **Display / h1** (700, `clamp(1.875rem,4vw,2.5rem)`, 1.1, -0.02em, serif): Page hero only (Landing headline, empty-state hero). `text-wrap: balance`; ceiling ≤6rem; floor letter-spacing ≥-0.04em.
- **Headline / h2** (700, `1.625rem`, 1.2, -0.02em, serif): Section titles (Dashboard modules, Model detail headings).
- **Title / h3** (700, `1.25rem`, 1, -0.01em, serif): Card titles, blueprint cell headers, `NumberedRow` labels.
- **Body** (400, `1rem`, 1.6, sans): Running prose, table cells, form help. Max `60–70ch`; data-dense panels may exceed.
- **Aux / Label** (500, `0.875rem`, 1.5, `0.02em`, sans): Meta, captions, muted subtext, `Pill` internals.
- **Mono** (400, `0.875rem`, 1.5, mono): `// mono` annotations, `CopyableId`, `JsonViewer`/`TerminalCard`, landing code tabs (`TABS` term/code), `CommandPalette` entries, nav pills (`pillLinkBase h-10 text-sm tracking-tight`).

**zh resolution.** The families above are the declared tokens; `:lang(zh)` overrides them in `src/index.css` — `h1–h3` and `.font-serif` (except `.font-mono`) resolve to the sans workhorse, because 324 subset glyphs cannot cover the console's and the landing's title vocabulary (the landing's block 01–04 titles and use-case directory alone use far more Han than the subset holds), and a missing glyph mixes serif with YaHei mid-headline. One exception ships serif on zh: `:lang(zh) .landing-shell h1`, whose glyphs are individually covered. Guard: `src/pages/landing-serif-coverage.test.tsx` parses the woff2 `cmap` and fails if hero title copy introduces an uncovered char — so widening the exception means re-cutting the subset first, not loosening the CSS.

### Named Rules
**The Serif-on-Title Rule.** Serif appears on `h1–h3` and emphatic quotes only; every button, input, nav pill, table head, and badge is sans or mono. No display font in UI labels. On `zh` this is an intent limited by subset coverage — see “zh resolution” above.
**The Mono-Means-Machine Rule.** If the string is machine-produced or copy-pasted (id, curl, sha256, error code, `model` field, SSE `data:`), it is `font-mono`. Human prose is never mono.
**The Integer-Pixel Baseline.** `html { font-size: 16px }` — every rem utility resolves to whole pixels (h-10=40, text-sm=14); fractional roots blur hairlines on low-DPI screens. `--control-h: 2.25rem` (36px) is the single interactive height for `Button`/`Input`/`Select`/nav triggers — one number, whole-page alignment.

## 4. Elevation

System is flat by default with hairline + luminance, not shadow depth. Elevation is `border-enterprise-border` + one luminance step (`#000 → #111113 → #18181c`), intensifying to `border-enterprise-border-strong` on hover; floating popovers/dropdowns use `shadow-hairline` (`var(--shadow-hairline)` — 1px 半透明描边 + 2px 微影, Vercel `--ds-shadow-border-small` 同款; dark variant swaps the ring to white-alpha). The `shadow-paper`/`shadow-paper-lg`/`clay-glow` tokens remain registered in `tailwind.config.js` but have no `src/` consumers.

### Shadow Vocabulary
- **Hairline** (`var(--shadow-hairline)`): floating surfaces — `DropdownMenuContent`, `CommandPalette`, create-org popover. The ONLY shadow with `src/` consumers.
- **Blueprint Hairline** (`border-enterprise-border` `gap-px` on `BlueprintGrid`): Grid and cell rules — not a shadow, but the primary depth cue.
- **Paper / Paper Large / Clay Glow** (`--shadow-paper`, `--shadow-paper-lg`, `--shadow-clay-glow`): registered in `tailwind.config.js`, no `src/` consumer — same status as the §2 registered palette.

### Named Rules
**The Flat-by-Default Rule.** Surfaces are flat at rest; depth is hairline or one luminance step. Shadow appears only as response to state (hover, focus, elevated modal) and never on enterprise-black where it is invisible — there, use border.

## 5. Components

Product-UI vocabulary: one family of shape, one focus treatment, one nav pattern, reused across the console's routes. Every interactive component carries `default · hover · focus · active · disabled · loading · error` or is documented as not needing one (e.g. `Badge` has no active).

### Buttons
- **Shape:** `rounded-full` on `button.tsx` (`rounded-control 8px` on inputs; `rounded-none` on shells/cells; `DEFAULT 10px` is the Tailwind default but components prefer `control/pill/none`). Never bare `rounded` (4px).
- **Primary:** `bg-enterprise-indigo text-enterprise-on-accent` (fill resolves to `-solid` `#4F46E5`); sizes `h-8 px-4 sm / h-[var(--control-h)] px-5 default (36px) / h-11 px-6 lg`, `text-sm font-medium`, `motion-reduce:transition-none` respected. Destructive variant `bg-enterprise-danger`. Split buttons join a primary `Button` (`rounded-r-none`) to a `DropdownMenuTrigger` (`rounded-l-none rounded-r-full`) — the ⌄ half keeps the indigo fill with a `border-l-white/20` seam.
- **Hover / Focus:** Hover steps to `bg-enterprise-strong` (`#4338CA`); secondary/outline hover is tonal (`bg-enterprise-raised`/`bg-enterprise-surface`); **focus-visible is `ring-2 ring-enterprise-indigo` with an offset (`ring-offset-2` on controls, `ring-offset-1`/`ring-inset` on compact pills) — never a shadow-only focus.**
- **Secondary / Ghost:** `secondary` = `bg-enterprise-surface border-enterprise-border`; `outline` = `border-enterprise-border bg-enterprise-bg`; `ghost` = borderless `text-enterprise-muted` + `hover:bg-enterprise-surface`. Disabled uses `opacity`/`muted` steps, never a heavy color.
- **IconButton:** `h-10 w-10 rounded-full` (`size="icon"`), `hover:bg-enterprise-surface`, `focus-visible:ring-2`.

### Chips / Badges
- **Style:** `Badge` via `stateBadge()` + `badge.tsx` — sole owner of state color (terminal palette). `rounded-full`, `font-mono text-xs`, `px-2.5 py-0.5`, with optional `dot` glyph. `AnnouncementPill` is a `border-enterprise-border bg-enterprise-surface` indented pill (`blueprint/AnnouncementPill.tsx`), not a generic chip.
- **State:** Colors map to deployment/training lifecycle (`creating|provisioning|loading|ready|idle|scaling_down|scaled_to_zero|cold_starting|training_hold|failed`, `queued|provisioning|initializing|running|checkpointing|finalizing|cancelling|completed|failed|cancelled`). No ad-hoc hue invention.

### Cards / Containers
- **Corner Style:** `rounded-none` for shells and grid cells (`BlueprintShell`, `BlueprintGridCell`), `rounded-control 8px` for nested wells/inputs.
- **Background:** `bg-enterprise-surface` panels on `bg-enterprise-bg` body; `bg-enterprise-raised` for inset headers (TerminalCard). Avoid nesting cards — choose wells or dividers.
- **Shadow Strategy:** border + luminance only (`hover:border-enterprise-border-strong`); `shadow-*` near-absent in the console. See §4.
- **Border:** `border border-enterprise-border` (`border-enterprise-border-strong` for emphasis). Hairline, never `border-left >1px` accent stripe.
- **Internal Padding:** `p-4`/`p-6` card, `px-3 py-2` row, `p-4` terminal. Never tighter than `8px`.

### Inputs / Fields
- **Style:** `Input`/`Textarea`/`Select`/`Label` (`ui/input.tsx`) — `h-[var(--control-h)]` (36px) `rounded-control border border-enterprise-border bg-enterprise-surface px-3 py-2 font-mono text-xs text-enterprise-text`, placeholder `text-enterprise-subtle`; `Label` is `font-mono text-xs text-enterprise-muted`.
- **Focus:** `focus-visible:ring-2 ring-enterprise-indigo ring-offset-2 ring-offset-enterprise-bg` + `border-enterprise-indigo` shift; no glow, no shadow-only focus.
- **Error / Disabled:** Error shows per-page `code:message` + Retry CTA beneath field (`InlineError` pattern, not an exported component); disabled `opacity-50` + muted. Raw JSON never in JSX — use `JsonViewer` + `unwrap` helpers.

### Navigation
- **Shell:** `Layout.tsx` — `min-h-screen bg-enterprise-bg text-enterprise-text`, sticky header `min-h-[55px] border-b border-enterprise-border`, rail `w-[220px] border-r border-enterprise-border` (desktop `lg:`), bottom `fixed border-t` (mobile: first 5 primary + More drawer). No floating nav, no glass.
- **Style:** `pillLinkBase` / `pillRailBase` — `inline-flex h-10 border border-transparent px-3 font-mono text-sm font-medium tracking-tight`, zero radius. Default `text-enterprise-muted`; hover `border-enterprise-border text-enterprise-text`; **active** `border-enterprise-indigo bg-enterprise-indigo text-white` (the one indigo fill). Focus ring `ring-2 ring-enterprise-indigo ring-offset-2 ring-offset-enterprise-bg`.
- **Header affordances:** `HealthProbe` dot (30s `GET /ready`), `CommandPalette` (`Cmd+K`), org `<select>`, create-org `+` popover, then the user `DropdownMenu` (avatar initial + name ⌄) — theme/language pills and logout live inside it, keeping one visual weight per control cluster. Sidebar `NAV_GROUPS` headings are collapsible chevron buttons, state persisted in `localStorage["togence:nav-collapsed"]`.
- **Floating menus:** `DropdownMenu`/`DropdownMenuContent`/`DropdownMenuItem` (`ui/dropdown-menu.tsx`) — anchored panel (no portal), `role=menu`/`menuitem`, Esc + outside-pointer close, `shadow-hairline`. `UsageMeter` (local to `src/pages/dashboard/cards.tsx`) is the quota-row recipe: label + `used / limit` mono pair + `h-1` track, neutral fill until 0.8 → warning, ≥1 → danger.
- **Mobile:** Primary 5 + `MoreHorizontal` overflow drawer; org switcher in header with `CopyableId`.

### Signature Components
- **BlueprintShell / BlueprintGrid:** Console page framing — `max-w-[1280px] rounded-none border-enterprise-border bg-enterprise-bg` shell, `gap-px` grid cells on `bg-enterprise-border` hairlines, hover `border-enterprise-border-strong`. Cells carry numbered mono labels.
- **TerminalCard:** `border-enterprise-border bg-enterprise-surface` with `bg-enterprise-raised` header, `font-mono` — ambient `data-bar`/scan detail is a liveness indicator, not decoration. `pre` inside scrolls `overflow-x:auto; max-width:100%`.
- **NumberedRow:** `mono n + title + desc + mono comment`, used in Landing `FEATURES` and `TRAIN_TABS`. Numbers earned (process order), never eyebrow scaffolding.
- **HealthProbe:** Header liveness dot polling `GET /ready` every 30s via TanStack Query `refetchInterval: 30000` (HealthProbe.tsx); states `ok|checking|down` with `motion-status` crossfade.

### Motion
- **Ledger:** `src/index.css` `:root` (the `/* 17 动效体系 */` block) owns every duration, ease and stagger-step token; `src/styles/motion.css` owns the keyframes and the global `prefers-reduced-motion` fallback. **This file names the roles, not the values** — the motion tiers are not mirrored here, so there is no second copy to drift.
- **Roles:** three routine duration tiers (fast / base / slow) for transitions; a scene family (reveal, reveal-cells, fade, grid, stagger-fade, sheen, ambient) for entrances and liveness; six ease curves (default / enter / exit / deck, plus in-out for looping ambience and linear for constant-rate indicators); four stagger steps (list / head / cells / generic).
- **Rule:** animate `transform` + `opacity` only, and gate every tier behind `prefers-reduced-motion` (§6 Do).

## 6. Do's and Don'ts

Carries every anti-reference from PRODUCT.md into enforceable visual guardrails.

### Do:
- **Do** use the `enterprise-*` semantic tokens (`bg-enterprise-bg/surface/raised`, `border-enterprise-border(-strong/-subtle)`, `text-enterprise-text/muted/subtle/dim`, `bg-enterprise-indigo`); reference `var(--…)` in CSS, never hard-coded `oklch(` in components (guarded `oklch:0`). The paper/PCS aliases (`text-ink`, `bg-clay`, `text-sage`…) stay registered but unused — don't revive them on new surfaces.
- **Do** show state as text + badge: `"503 cold_start · Retry-After 5s"`, `"429 TOKEN_RATE_LIMITED"`, `stateBadge()` label — never color alone.
- **Do** keep surfaces flat with hairlines; add shadow only on hover/modal, and on black use border + luminance step instead of shadow.
- **Do** keep headings `text-wrap: balance` and cap `60–70ch` on prose; `pre`/terminal `overflow-x:auto` at all breakpoints — **test headline overflow at every breakpoint; if `clamp(max)` overflows, reduce or rewrite.**
- **Do** animate only `transform` + `opacity` (with `will-change`), tiered `150/220/360ms` (`ease-default cubic-bezier(0.25,0.1,0.25,1) / ease-enter 0.16,1,0.3,1 / ease-exit 0.4,0,1,1`), staggered `50ms` lists; gate behind `prefers-reduced-motion` (`0.01ms`).
- **Do** vary spacing for rhythm — `section-gap:100px` between landing bands, dense `gap-3` inside cards, airy `py-16` between app sections.
- **Do** reuse primitives: `cn()` is opaque `filter(Boolean).join(' ')`, no `clsx`/`tw-merge`; `JsonViewer`/`CopyableId` + `unwrap` for backend payloads, never `JSON.stringify` in JSX.
- **Do** mirror the 3-prefix proxy table (`api|health|ready`, boundary-anchored) in `vite.config.ts` + `nginx.conf` (`proxy_buffering off`, `proxy_cache off`, `try_files $uri /index.html`) when adding routes; keep `build:manualChunks.vendor` for React/Query/Zustand.

### Don't:
- **Don't** use warm-cream body backgrounds (`oklch L 0.84-0.97, C<0.06, hue 40-100`, names like `--paper/--cream/--sand/--bone/--linen`); body is `enterprise-bg` (`#fff` light / `#000` dark) — warmth is carried by typography/imagery, not global tint.
- **Don't** use Tailwind default colors (`zinc-*`, `emerald-*`, `amber-*`, `red-*`, `blue-*`, `slate-*`, `gray-*`) in `src/`; state color only via `stateBadge()`/`badge.tsx` (guarded `tailwind:0`).
- **Don't** use bare `rounded` (4px) — use `rounded-control 8px / card 16px / row 12px / pill 9999px / md 12px / lg 16px / xl 24px` (guarded `bareRounded:0`).
- **Don't** use `border-left` or `border-right >1px` as a colored accent on cards/alerts/callouts — use full borders, background tints, leading numbers/icons, or nothing.
- **Don't** use `background-clip:text` with a gradient — decorative, never meaningful; use a single solid weight/size for emphasis.
- **Don't** default to glassmorphism (blur + glass cards) — rare and purposeful, or nothing.
- **Don't** ship hero-metric templates (big number + small label + gradient accent) or identical `icon+heading+text` card grids endlessly — vary topology (stacked / side-by-side / asymmetric) and use tables/lists where data wants them.
- **Don't** add a tiny uppercase tracked eyebrow above every section — one deliberate kicker as a brand system is voice; an eyebrow on every section is AI grammar. Same for numbered `01/02/03` markers — only where order carries information. On the landing page that is the four-block reading order itself: `LANDING_SECTIONS` in `src/pages/landing/content.ts` is the single source for 01–04 (sovereignty → mechanism → compare → pricing), and the right-edge rail plus every section header derive their figure number from `sectionIndex()`; the decision sequence *is* the number. (2026-10-18 replaced the old argument, which pointed at a six-step `landing.features` strip that the rewrite deleted; the same day the fifth block `paths` was cut to four and its slot became an unnumbered closing block, on the hero's precedent — a signature is not a decision, and numbering it would make the argument lie.)
- **Don't** mix auth surfaces or duplicate envelope peeling — those are transport rules, not design rules; they live in `AGENTS.md` §Architecture & Data Flow (Dual auth / Envelope peeling) and `frontend-contract.md` §2, §4.1.
- **Don't** animate layout properties (`width/height/top/left`) unless truly needed; use `transform`/`opacity` only; never without a `prefers-reduced-motion` crossfade/instant fallback.
- **Don't** gate content visibility on a class-triggered transition — reveals must enhance an already-visible default; transitions pause on hidden tabs/headless renders and the section ships blank.
- **Don't** invent standard affordances — keep buttons, selects, modals, scrollbars native; `ThemeToggle`, `CommandPalette`, and `Layout` rail/drawer follow platform conventions, not flavor.
