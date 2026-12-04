---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0229-brand-artwork-is-approved-currentcolor-aware-and-theme-adaptive.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7289c4ad177c538dfe1b0eb5c278bc3462e07f64afa7c0328cb4ee93d27d97f0
---

# Frontend ADR-0229: Brand artwork is approved, currentColor-aware, and theme-adaptive

## Context

The wordmark and square mark are shared across headers, avatars, and public surfaces.

## Decision

Keep approved vector geometry, render letterforms with currentColor, and use the indigo token for the accent.

## Consequences

Brand assets remain recognizable without hard-coded colors or artwork drift.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/Logo.tsx:8`, `src/components/Logo.tsx:32`

```text
/**
 * Togence wordmark — vectorized from the approved artwork (lowercase engineered
 * mono letterforms; t's crossbar extends as a rail terminating in an indigo
 * block above the final e). Letters use currentColor (follows
 * text-enterprise-*); accent uses var(--enterprise-indigo), so it adapts to
 * dark / light surfaces.
 * Source assets: public/brand/ (logo.svg, logo-light.svg, logo-mono.svg).
 */
/**
 * Togence mark — square token-cell ring with an indigo cursor block plugging
 * its bottom-right corner (the sampled token). 1:1 mark for headers, avatars,
 * favicon-derived contexts.
 */
```
