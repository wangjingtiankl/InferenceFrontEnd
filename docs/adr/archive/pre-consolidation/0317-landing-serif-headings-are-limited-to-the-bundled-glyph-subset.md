---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0317-landing-serif-headings-are-limited-to-the-bundled-glyph-subset.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c2108df93596e30013aed5b1b074898defaf18c07c0068d2d2116adf01510c0e
---

# Frontend ADR-0317: Landing serif headings are limited to the bundled glyph subset

## Context

The public hero h1 uses a 326-glyph Noto Serif SC subset because a full weight is about 15 MB. Missing glyphs fall back per character and create mixed serif and sans headings that static checks cannot see.

## Decision

Only the hero h1 receives the serif exception, and its Chinese glyphs must be a subset of the actual woff2 cmap. The test parses cmap directly with Node Brotli, handles untransformed cmap table variants, excludes Latin text served by Source Serif 4, and rejects vacuous passes where no h1 or only an i18n key path was found.

## Consequences

Hero copy changes must preserve glyph coverage or expand the font asset deliberately. New serif selectors require updating the guard, and the repository must not maintain a second hand-written character inventory that can drift from the font.

See [archived source comments](archive/source-comments/0317-landing-serif-headings-are-limited-to-the-bundled-glyph-subset.md).
