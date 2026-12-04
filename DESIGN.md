---
doc-type: design
status: living
owner: src/index.css
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
watch-paths:
  - src/index.css
  - tailwind.config.js
  - src/styles/motion.css
  - src/components/ui/*.tsx
  - src/components/blueprint/**
  - src/components/Layout.tsx
  - .token-baseline.json
trigger: changing design tokens, typography, component visuals, motion, or enforceable design constraints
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

The token block above is the machine-readable mirror consumed by the `.impeccable` toolchain and checked against `src/index.css` by `pnpm check:design-tokens`. Change the CSS ledger first, then mirror the block. Prose names roles, not duplicate values.

## 1. System

One enterprise-token surface joins landing and console: black/neutral surfaces, hairline borders, indigo as the only saturated signal, serif titles, sans body/UI, and mono machine facts. Depth is luminance and borders, not shadow. State is the interface: badges, explicit lifecycle labels, and `code:message` errors.

The Paper×Clay×Sage/shadcn aliases remain registered in `src/index.css` and `tailwind.config.js` but have no `src/` consumers. Do not revive them on new surfaces. Reject cream washes, glassmorphism, gradient text, decorative side stripes, hero-metric templates, and identical icon-card grids.

## 2. Color

- `enterprise-*` semantic tokens are the only live palette. Indigo is the sole saturated carrier for primary action, active nav, focus, and landing rhythm; keep it rare.
- Use `-solid` for fills, `-ink` for text, and the base hue for rings so dark/light contrast remains intentional.
- Neutral depth is `bg → surface → raised`; text uses `text → muted → subtle → dim`. Borders carry hairlines and grid rules.
- `enterprise-terminal` stays dark in every theme. Code panels must not become pale gray in light mode.
- No `oklch(` literals or Tailwind default color scales in `src/`. State color belongs to `stateBadge()`/`badge.tsx`; never invent ad-hoc hues.
- Destructive is for errors, failed states, and irreversible emphasis, never a large fill.

## 3. Typography

- **Display/headline/title:** Source Serif 4 + Noto Serif SC, with system serif fallback. Serif is editorial and appears only on titles or emphatic narrative.
- **Body/UI:** Public Sans + system CJK sans. Running prose, forms, tables, navigation, and labels stay sans.
- **Machine voice:** JetBrains Mono for ids, sha256, curl, error codes, `model`, SSE `data:`, `Retry-After`, and copyable values. Human prose is never mono.
- Keep the declared scale and `16px` root; rem utilities should resolve to whole pixels. Prose caps at roughly `60–70ch`; headings use `text-wrap: balance`.
- `:lang(zh)` resolves titles to sans because the serif subset cannot cover console vocabulary. The sole exception is `.landing-shell h1`; `landing-serif-coverage.test.tsx` parses the font cmap and fails on uncovered hero glyphs. Widen the subset before widening the exception.
- Buttons, inputs, nav pills, table heads, and badges never use display type.

## 4. Elevation

Flat by default. Use `border-enterprise-border` plus one luminance step; hover may strengthen the border. `shadow-hairline` is the only shadow with active consumers and belongs to floating menus, command palette, and popovers. On enterprise black, prefer border/luminance because shadow is invisible. Paper/clay shadow tokens remain unused.

## 5. Components

### Buttons and controls

- Primary uses indigo solid fill and on-accent text; secondary/outline use surface + border; ghost is borderless muted text. Destructive is a variant, not a new component.
- Focus-visible always has a visible indigo ring with offset; never shadow-only focus. Disabled uses opacity/muted steps.
- Inputs use the shared control height, control radius, surface fill, mono text, and field-level `code:message` errors.

### Badges, cards, and grids

- `Badge`/`stateBadge()` solely own state color and pair color with text/icon. No ad-hoc status palette.
- Shells and grid cells are square; nested wells/inputs use the control radius. Avoid nested cards—choose wells or dividers.
- `BlueprintShell`/`BlueprintGrid` use `gap-px` hairlines as structure. `TerminalCard` is dark, mono, and horizontally scrollable.

### Navigation

- `Layout` uses a sticky header, desktop rail, and mobile primary-five + More drawer. No floating glass nav.
- Nav pills are mono, zero-radius, bordered only on hover/active; active is the one indigo fill.
- Dropdowns anchor without portals and must not be clipped by ancestor overflow. Keep one visual weight per header cluster.

### Motion

`src/index.css` owns duration/ease/stagger tokens; `src/styles/motion.css` owns keyframes and reduced-motion fallback. Animate `transform`/`opacity` only. Motion must enhance already-visible content; never gate visibility on a class-triggered transition. `prefers-reduced-motion` collapses or disables every tier.

## 6. Do and don't

**Do**

- Use semantic `enterprise-*` tokens and shared primitives.
- Show state as text + badge, including cold start and rate limits.
- Keep surfaces flat, headings balanced, prose measured, and terminal content scrollable.
- Reuse `cn()` (`filter(Boolean).join(' ')`), `JsonViewer`, and `CopyableId`; never render raw JSON in JSX.
- Preserve the `api|health|ready` proxy boundary in Vite and nginx when routes change.

**Don't**

- Use warm-cream body tint, Tailwind default colors, bare `rounded`, gradient text, glass cards, or colored side-stripe accents.
- Add hero-metric blocks, repetitive icon-card grids, tiny uppercase eyebrows on every section, or numbers without a real sequence.
- Revive unused paper/clay/sage aliases or unused shadow tokens.
- Convey state by color alone, hide errors behind a spinner, or invent undo for irreversible actions.
- Animate layout properties, gate content on transitions, or omit reduced-motion behavior.
- Mix auth surfaces or duplicate envelope peeling; those are transport rules in `AGENTS.md` and `frontend-contract.md`.
