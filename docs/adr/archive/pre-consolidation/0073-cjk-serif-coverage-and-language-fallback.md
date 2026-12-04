---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0073-cjk-serif-coverage-and-language-fallback.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4e520d3cbf4dfa2706cbffc0c233df30c097b2c4d322d86d8fa6d8bbc8e612f5
---

# Frontend ADR-0073: CJK serif coverage and language fallback

## Context

The Noto Serif SC subset has about 331 glyphs, so unrestricted Chinese serif mixes glyph families; older 326-glyph references are stale.

## Decision

Keep English Source Serif, switch Chinese headings to paired sans via :lang(zh), exempt mono identifiers, and allow only the tested landing hero h1 back to serif.

## Consequences

New Chinese copy must update the subset or coverage guard; the hero exception stays narrow and test-enforced.

See [archived source comments](archive/source-comments/0073-cjk-serif-coverage-and-language-fallback.md).
