---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0312-public-developer-docs-are-locale-correct-and-defensively-rendered.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d07d6431a5fb0135e9c47ceffd8fd9cc342efe863fd6cf216111ab0091c7fadd
---

# Frontend ADR-0312: Public developer docs are locale-correct and defensively rendered

## Context

The docs page is a public zh and /en surface outside the console layout. Its endpoint reference is fetched from the same-origin OpenAPI JSON asset at runtime, while code samples are intentional literals rather than translated locale entries.

## Decision

The page must render before login, normalize public language links, tolerate missing or thin schema fields without inventing content, and retain a failure state plus raw-spec download when the asset is unavailable. Console-return links are removed because they dead-end anonymous readers.

## Consequences

Anonymous and English readers must receive a complete public experience, schema optionality cannot become undefined UI, missing assets must be diagnosable, and tests must distinguish real rendered spec copy from paths merely present in code-sample literals.

See [archived source comments](archive/source-comments/0312-public-developer-docs-are-locale-correct-and-defensively-rendered.md).
