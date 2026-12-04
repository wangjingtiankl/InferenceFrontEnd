---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0068-landing-philosophy-token-source.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 757aa26426a9764711523b539f5395463060aa8dda349f4c6783802fa3cd7c74
---

# Frontend ADR-0068: Landing philosophy token source

## Context

Landing enterprise colors need a stable source rather than scattered literals.

## Decision

Keep the Enterprise Black palette as a single-source mirror in the root token layer.

## Consequences

Landing color changes flow from tokens; direct literals bypass theme and tooling contracts.

See [archived source comments](archive/source-comments/0068-landing-philosophy-token-source.md).
