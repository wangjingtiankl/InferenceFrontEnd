---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0069-accent-roles-and-alpha-modifier-channel-tokens.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 701b2b140a03fe85d249bda241af135eaa650ee7d89387bcf203618863a676c3
---

# Frontend ADR-0069: Accent roles and alpha-modifier channel tokens

## Context

Text, fills and rings have different contrast jobs, and Tailwind opacity modifiers do not work with plain var() colors.

## Decision

Store RGB channel triplets; map text to -ink, fills/borders to -solid, rings to base hue, and keep on-accent text AA-safe in both themes.

## Consequences

Modifiers work without losing theme remapping; hue/role changes must preserve contrast.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:72`, `src/index.css:86`, `src/index.css:111`

```text
/* Accent role tokens — RGB channel triplets so Tailwind `/NN` alpha modifiers compile
       (var() colors can't take modifiers; rgb(var(--x) / <alpha-value>) can).
       text-enterprise-* → -ink (readable on dark surfaces AND its own tints);
       bg-/border-enterprise-* → -solid (AA ≥4.5:1 vs --enterprise-on-accent white text);
       ring-enterprise-* → base hue (max-visibility focus signal). */
/* theme-invariant: text color that is AA-safe on every -solid/-strong fill */
/* Accent role tokens（light）— -ink 需要更深档以在自身 /15 淡色底上 ≥4.5:1；
       -solid 与 dark 同值（浅色 accent 步本身就是 AA 填充级）。 */
```

### `tailwind.config.js:55`, `tailwind.config.js:58`, `tailwind.config.js:59`, `tailwind.config.js:60`, `tailwind.config.js:61`, `tailwind.config.js:62`, `tailwind.config.js:63`, `tailwind.config.js:64`

```text
// AA-safe text on any accent solid/strong fill (theme-invariant white)
// Accent role split — one hue, three jobs (WCAG AA):
//   text-enterprise-{h} → -ink  : readable on dark surfaces AND its own /15 tint
//   bg-enterprise-{h}   → -solid: fill that keeps white/on-accent text ≥4.5:1
//   border-enterprise-{h} → -solid: edges pair with fills; channel form keeps /NN alive
//   ring-enterprise-{h} stays the base signal hue (brightest focus affordance on dark).
// -ink/-solid are RGB channel triplets so `/NN` alpha modifiers compile
// (plain var() colors silently emit no CSS for opacity-modifier utilities).
```
