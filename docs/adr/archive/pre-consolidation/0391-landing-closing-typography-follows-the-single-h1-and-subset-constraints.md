---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0391-landing-closing-typography-follows-the-single-h1-and-subset-constraints.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c07192973df1d497cb6559f97c1704d9c4c81eaf4fc01ae48dcdf74ebd6c6674
---

# Frontend ADR-0391: Landing closing typography follows the single-h1 and subset constraints

## Context

closing.tsx uses large typographic copy and a closing eyebrow treatment.

## Decision

Maintain one page-level h1, respect the loaded font subsets, avoid an eyebrow capsule in closing, and keep the closing title responsive to translated text.

## Consequences

The page does not request unavailable font weights, duplicate the document outline, or clip localized headings.

See [archived source comments](archive/source-comments/0391-landing-closing-typography-follows-the-single-h1-and-subset-constraints.md).
