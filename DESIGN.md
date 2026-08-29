---
name: InferenceFrontEnd
description: Paper-instrument console for the LLM lifecycle — one org-scoped path from weights to stream.
colors:
  paper: "oklch(1 0 0)"
  paper-warm: "oklch(0.98 0.012 75)"
  paper-warm-deep: "oklch(0.94 0.012 75)"
  ink: "oklch(0.21 0.015 55)"
  ink-soft: "oklch(0.42 0.015 55)"
  ink-muted: "oklch(0.50 0.02 55)"
  clay: "oklch(0.58 0.14 35)"
  clay-deep: "oklch(0.52 0.14 35)"
  clay-ink: "oklch(0.16 0.015 55)"
  sage: "oklch(0.62 0.07 145)"
  border: "oklch(0.92 0.01 75)"
  border-strong: "oklch(0.88 0.01 75)"
  destructive: "oklch(0.62 0.19 25)"
typography:
  display:
    fontFamily: "\"Source Serif 4\", \"Noto Serif SC\", \"Songti SC\", serif"
    fontSize: "clamp(1.75rem, 4vw, 2.25rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "\"Source Serif 4\", \"Noto Serif SC\", serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "\"Source Serif 4\", serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.01em"
  body:
    fontFamily: "\"Public Sans\", \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  label:
    fontFamily: "\"Public Sans\", system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.02em"
  mono:
    fontFamily: "\"JetBrains Mono\", \"SF Mono\", monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  pill:
    fontFamily: "\"Public Sans\", \"JetBrains Mono\", system-ui, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.02em"
rounded:
  sm: "0.375rem"
  md: "0.5rem"
  lg: "0.75rem"
  xl: "0.75rem"
  "2xl": "1rem"
  "pill": "9999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.clay}"
    textColor: "{colors.paper}"
    rounded: "{rounded.xl}"
    padding: "0 16px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.clay-deep}"
    textColor: "{colors.paper}"
    rounded: "{rounded.xl}"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.paper-warm}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "0 16px"
  button-outline:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "0 16px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.2xl}"
    padding: "24px"
  badge-default:
    backgroundColor: "#18181b"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "36px"
---

# Design System: InferenceFrontEnd

## 1. Overview: The Archival Instrument

**Creative North Star: "The Archival Instrument"**

A lit operations room, not a marketing stage. InferenceFrontEnd is a paper-instrument console: pure-white paper surfaces carry ink and clay, with sage as a quiet secondary signal. Information is set like an archive — Source Serif 4 for hierarchy, Public Sans for operation, JetBrains Mono for the machine (IDs, hashes, SSE deltas). The system reads as precise, calm, and instrumental: calm at the dashboard, deliberately dense at ModelDetail / DeploymentDetail / TrainingDetail where state machines demand it.

Density is progressive. Dashboard shows three counts and a gateway probe; detail routes expose the full table, the stream, and the stage view. The layout is a sticky paper header with a bottom rule, a left instrument rail on desktop (rounded-2xl white cards, 12–16px soft shadows), and a fixed bottom tab bar on mobile. Every async handoff — `validating → available`, `creating → provisioning → loading → ready`, `queued → running → completed` — is a legible state, not a spinner.

This system explicitly rejects the SaaS-cream generic dashboard: no warm beige body tint, no identical card grids with the same icon+heading+text, no tiny uppercase tracked eyebrow over every section, no numbered scaffolds, no side-stripe `border-left` accents, no `background-clip: text` gradient text, no glassmorphism blur cards, and no hero-metric template. It also rejects the inverse cliché of an all-dark neon terminal. The paper is the point; color is rare and meaningful.

**Key Characteristics:**
- Paper-first: `oklch(1 0 0)` surfaces, `oklch(0.98 0.012 75)` warm paper for secondary blocks, ink `oklch(0.21 0.015 55)` for all primary text.
- Serif for hierarchy, sans for operation, mono for the machine — never mixed without purpose.
- Instrument rail + paper header: sticky, bordered, lightly blurred (`bg-white/90 backdrop-blur`).
- Shadows are paper shadows only — diffuse `oklch(0 0 0 / 0.04)` at rest, clay glow `oklch(0.58 0.14 35 / 0.25)` only on clay actions.
- State is typographic and textual before it is chromatic.

## 2. Colors: The Paper × Clay × Sage System

A restrained palette: tinted neutrals carry the surface; one saturated clay carries action (≤10% of any screen); sage marks liveness and success; ink holds the text. Warmth comes from typography and paper, not from a beige background.

### Primary
- **Clay** (`oklch(0.58 0.14 35)`): The only saturated action color. Primary button fill, active nav (`bg-[oklch(0.58_0.14_35)] text-white`), logo mark (`IA`), and focus ring (`ring-[oklch(0.58_0.14_35)]`). Hover deepens to `oklch(0.52 0.14 35)`. Its rarity is the point — never as a background wash.
- **Clay Deep** (`oklch(0.52 0.14 35)`): Hover/pressed state for clay. Not a separate brand hue.
- **Clay Ink** (`oklch(0.16 0.015 55)`): Dark clay for the secondary "Create org" solid (`bg-[oklch(0.21_0.015_55)]` → `hover:bg-[oklch(0.16_0.015_55)]`). Used sparingly for density where clay would compete with itself.

### Secondary
- **Sage** (`oklch(0.62 0.07 145)`): Liveness and completion. Org dot, progress bar (`h-1 bg-[oklch(0.62_0.07_145)]`), `Badge success` (`emerald-100` family maps here semantically). Never as a primary CTA — it confirms, it does not invite.

### Neutral
- **Paper** (`oklch(1 0 0)`): Body, card, header, input backgrounds. The system's body bg is true white, not warm-cream.
- **Paper Warm** (`oklch(0.98 0.012 75)`): Secondary surface — secondary/ghost button hover, nav hover, muted blocks (`rounded-xl bg-[oklch(0.98_0.012_75)]`), badge outline backing. Tinted 0.012 chroma toward the clay hue, not toward generic warmth.
- **Paper Warm Deep** (`oklch(0.94 0.012 75)`): Pressed warm state.
- **Ink** (`oklch(0.21 0.015 55)`): Primary text, card title, selection text. Meets ≥4.5:1 on paper.
- **Ink Soft** (`oklch(0.42 0.015 55)`): Inactive nav text, de-emphasized UI.
- **Ink Muted** (`oklch(0.50 0.02 55)`): Descriptions, placeholders, helper text. The lightest text still ≥4.5:1 on paper-warm; bump toward ink if close.
- **Border** (`oklch(0.92 0.01 75)`): Default hairline for cards, inputs, header rule.
- **Border Strong** (`oklch(0.88 0.01 75)`): Dashed capacity blocks, emphasized dividers.
- **Destructive** (`oklch(0.62 0.19 25)`): Error fill and `Badge danger`. Always paired with white text; error blocks use `bg-red-50 text-red-700/800` with `border-red-200` for inline alerts and `bg-zinc-900 text-zinc-100` for raw JSON previews.

### Named Rules
**The Paper Rule.** Body is `oklch(1 0 0)`, never warm cream. Warmth is carried by type and by the 0.012-chroma paper-warm blocks, not by a tinted page.

**The One Clay Rule.** Clay appears only for the primary action on a screen. If two buttons compete, one becomes outline or ghost. Clay never floods a section background.

**The Sage Confirms Rule.** Sage means "live / complete." Do not use it for CTAs.

## 3. Typography

**Display Font:** "Source Serif 4" (with "Noto Serif SC", "Songti SC", serif)
**Body Font:** "Public Sans" (with "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif)
**Label/Mono Font:** "JetBrains Mono" (with "SF Mono", monospace)

**Character:** Serif commands, sans operates, mono transcribes. Headings are serif with `letter-spacing: -0.02em` and `text-wrap: balance`; body is 14–16px sans at `line-height: 1.6` capped at 65–75ch; labels and state badges are 11–12px sans medium at `tracking: 0.02em`; hashes, IDs, and stream deltas are JetBrains Mono. No font pairing that is similar-but-not-identical — the contrast axis is serif × sans × mono, deliberate.

### Hierarchy
- **Display** (700, `clamp(1.75rem, 4vw, 2.25rem)`, 1.1, -0.02em): Page titles — Dashboard, ModelDetail, Playground. Serif. One per viewport. `text-wrap: balance`.
- **Headline** (700, 1.5rem, 1.2, -0.02em): Section heads inside cards. Serif.
- **Title** (700, 1.125rem, 1, -0.01em): CardTitle. Serif, `leading-none`.
- **Body** (400, 0.875rem, 1.6, normal): Default UI text, CardDescription, form labels. `max-width: 65–75ch` for prose blocks; description muted `oklch(0.50 0.02 55)`.
- **Label** (500, 0.75rem, 1.4, 0.02em): Badges, tabs, captions, `Label` component. Sans medium; mono variant at 10–11px for `?orgId=` and state pills.
- **Mono** (400, 0.75rem, 1.5): IDs (`baseModelId`, `deployment.name`), hashes, SSE `data:` lines, raw JSON (`bg-zinc-900`). Always `font-mono`.

### Named Rules
**The Serif Commands Rule.** H1–H3 are always Source Serif 4. Body never is.

**The Mono Means Machine Rule.** If the string came from the API or the gateway (IDs, hashes, `code: message`), set it in mono.

## 4. Elevation

Flat paper by default, with two precise shadow roles. The system uses tonal layering (paper → paper-warm → border) for hierarchy; shadows are not ambient decoration.

One paragraph: Surfaces are flat at rest. Cards float by 4–16px diffuse black at 4% (`oklch(0 0 0 / 0.04)`), headers by the same. Clay actions alone carry a tinted glow at rest. No glass, no blur cards, no multi-stop neomorphic stacks.

### Shadow Vocabulary
- **Paper Lift** (`0 4px 16px oklch(0 0 0 / 0.04)`): Card (`rounded-2xl`), side rail (`rounded-2xl bg-white`), sticky header. The only shadow at rest for neutrals.
- **Paper Lift Large** (`0 8px 24px oklch(0 0 0 / 0.04)`): Featured content block on Layout (`rounded-[24px]` hero strip), modal-like emphasis.
- **Clay Glow** (`0 2px 8px oklch(0.58 0.14 35 / 0.25)`): Primary button and active nav pill at rest. Signals "pressable primary"; not used on neutral surfaces.
- **Focus Ring** (`ring 2px oklch(0.58 0.14 35)`): Keyboard focus for buttons/inputs. Replaces shadow; offset via `focus-visible:ring-2`.

### Named Rules
**The Flat-By-Default Rule.** No shadow without a reason. Tonal steps (white → paper-warm → border) do the work; shadows appear only at the card edge or on the clay primary.

**The No Glass Rule.** `backdrop-blur` is allowed only on the sticky header (`bg-white/90 backdrop-blur`) over scrolling content. Never on cards or buttons.

## 5. Components

All components reference the paper/ink/clay/sage tokens. Radius scale: `md 0.5rem` for inputs, `xl 0.75rem` for buttons/tabs, `2xl 1rem` for cards, `pill 9999px` for badges, `[24px]` for the featured strip.

### Buttons
- **Shape:** `rounded-xl` (0.75rem). Pill is reserved for badges.
- **Primary:** `bg-[oklch(0.58_0.14_35)] text-white`, `hover:bg-[oklch(0.52_0.14_35)]`, `shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]`, `h-9 px-4 text-sm font-medium`, `focus-visible:ring-[oklch(0.58_0.14_35)]`, `disabled:opacity-50`.
- **Hover / Focus:** Clay deepens; focus ring replaces glow. Transition is `transition-colors` only (no layout animation).
- **Secondary:** `bg-[oklch(0.98_0.012_75)] text-[oklch(0.21_0.015_55)] border border-[oklch(0.92_0.01_75)]`, hover `bg-[oklch(0.94_0.012_75)]`. Used for non-primary actions.
- **Outline:** `border border-[oklch(0.92_0.01_75)] bg-white`, hover `bg-[oklch(0.98_0.012_75)] hover:border-[oklch(0.88_0.01_75)]`. For "Manage / View" affordances.
- **Ghost:** `hover:bg-[oklch(0.98_0.012_75)] text-[oklch(0.50_0.02_55)] hover:text-[oklch(0.21_0.015_55)]`. For logout, tertiary.
- **Destructive:** `bg-[oklch(0.62_0.19_25)] text-white`. Pair inline alerts (`bg-red-50 text-red-700`) nearby — destructive button is action, alert is state.
- **Sizes:** `sm h-8 px-3 text-xs`, `default h-9 px-4 text-sm`, `lg h-10 px-8 text-sm`, `icon h-9 w-9`, all `rounded-xl`.

### Chips / Badges
- **Style:** `inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold`. Variants map to `stateBadge(state)` in `badge.tsx`: `success` emerald for `ready/idle/available/completed`, `info` blue for provisioning/loading/running, `warning` amber for `scaling_down/scaled_to_zero`, `danger` red for `failed/cancelled`, `secondary` zinc fallback. Org pill: `bg-[oklch(0.98_0.012_75)] border-[oklch(0.92_0.01_75)] font-mono text-[10px]`.
- **State:** Never color-only — badge label carries the state string. Enumeration of 9 deployment + 10 training states is canonical; map via `stateBadge`, do not invent colors.

### Cards / Containers
- **Corner Style:** `rounded-2xl` (1rem) for Card and side rail; `rounded-[24px]` only for the featured strip.
- **Background:** `bg-white` on paper body. Alternate section is `bg-[oklch(0.98_0.012_75)]` with no shadow.
- **Shadow Strategy:** `shadow-[0_4px_16px_oklch(0_0_0/0.04)]` at rest; no hover lift. Featured strip `0 8px 24px` variant.
- **Border:** `border border-[oklch(0.92_0.01_75)]` always; dashed `border-dashed border-[oklch(0.88_0.01_75)]` for empty/capacity blocks.
- **Internal Padding:** `CardHeader p-6` + `space-y-1.5`, `CardContent p-6 pt-0`, `CardFooter flex items-center p-6 pt-0`. Rail interior `p-2`; header `px-4`.

### Inputs / Fields
- **Style:** `h-9 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm`, placeholder `text-zinc-500` (≥4.5:1 on white). Select/Textarea share the same stroke. Label is `text-sm font-medium`.
- **Focus:** `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900` (inputs) or `focus:border-[oklch(0.58_0.14_35)]` (org switcher). No glow beyond the ring.
- **Error / Disabled:** Inline error uses `rounded bg-red-50 p-3 text-sm text-red-700`; raw payload preview uses `bg-zinc-900 text-zinc-100 rounded p-3 text-xs`. Disabled is `opacity-50 pointer-events-none`.

### Navigation
- **Left rail (desktop):** Inside `rounded-2xl border bg-white p-2` shell. Item is `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm transition`. Default `text-[oklch(0.42_0.015_55)] hover:bg-[oklch(0.98_0.012_75)] hover:text-[oklch(0.21_0.015_55)]`; active `bg-[oklch(0.58_0.14_35)] text-white shadow-[0_2px_8px_oklch(0.58_0.14_35/0.25)]` with bilingual label (`label` CN + `sub` EN, sub `opacity-60` on active). Active state is clay fill, not a border accent.
- **Header:** Sticky `z-40 border-b border-[oklch(0.92_0.01_75)] bg-white/90 backdrop-blur`. Logo is `h-8 w-8 rounded-[9px] bg-[oklch(0.58_0.14_35)] font-mono text-white`. Org switcher is `h-9 rounded-xl border bg-white` native select plus `w-32 rounded-xl` new-org input.
- **Bottom bar (mobile):** `fixed bottom-0 border-t bg-white p-2` with `rounded-xl px-3 py-2.5 text-xs font-medium`; active is clay pill, inactive is `border bg-[oklch(0.98_0.012_75)]`. Hidden at `lg:`.

### Observability / Data Views
- **Json preview:** `overflow-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100 font-mono` (`pre`). Used for GPU catalog, billing, observability, and `details > Raw JSON`. Always inside a card, never full-bleed.
- **Inline docs:** State strings and codes (`code: message`, `?orgId=`, `validating→available`) set in mono within muted blocks.

## 6. Do's and Don'ts

### Do:
- **Do** keep the body `oklch(1 0 0)` and let `oklch(0.98 0.012 75)` do the secondary-surface work — paper hierarchy, not beige branding.
- **Do** use clay `oklch(0.58 0.14 35)` for exactly one primary action per screen; secondary actions are outline/ghost.
- **Do** pair every color with a label — badge text, `code: message` with `InlineError` Retry, never color-only status.
- **Do** set h1–h3 in Source Serif 4 at `tracking -0.02em` with `text-wrap: balance`; body in Public Sans at 65–75ch.
- **Do** use `rounded-xl` (0.75rem) for controls, `rounded-2xl` (1rem) for cards, and `pill` only for badges.
- **Do** render shadows as paper lifts (`oklch(0 0 0 / 0.04)`) and clay glow only on the primary button — flat by default.
- **Do** surface the full state machine in text (`creating→provisioning→loading→ready`, `queued→running→completed`) via `stateBadge`.
- **Do** respect `prefers-reduced-motion` — transitions are `transition-colors` only; any reveal needs a crossfade/instant fallback.

### Don't:
- **Don't** tint the body toward warm cream/sand/parchment — `oklch(0.84–0.97, C < 0.06, hue 40–100)` as page bg is the AI default and is explicitly rejected by PRODUCT.md.
- **Don't** use `border-left` or `border-right` >1px as a colored accent on cards, alerts, or list items — use full borders, background tints, or leading icons instead.
- **Don't** use `background-clip: text` gradient text for emphasis — use weight or size in a single solid color.
- **Don't** add glassmorphism blur cards decoratively — blur is limited to the sticky header.
- **Don't** repeat the hero-metric template (big number + small label + gradient accent + supporting stats) — show counts inside typed cards with a muted description and an outline action.
- **Don't** build identical card grids (same-sized icon+heading+text cards tiled endlessly) — vary decomposition: counts, tables, and detail views with progressive disclosure.
- **Don't** put a tiny uppercase tracked eyebrow over every section — one deliberate kicker is voice, many are AI grammar.
- **Don't** number sections `01 / 02 / 03` as default scaffolding — numbers only when order carries information (a real sequence).
- **Don't** introduce a new palette hue outside clay/sage/border/ink — extend via tonal ramps of existing hues, not new families.
- **Don't** let text overflow its container — test serif headings at every breakpoint; reduce `clamp()` max or rewrite copy if it clips.
