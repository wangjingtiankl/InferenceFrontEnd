---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0441-playground-errors-use-one-raw-code-taxonomy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d574f894ad605338039dc2da365de55dc7d86b466be519147f4a13757d5b4de6
---

# Frontend ADR-0441: Playground errors use one raw-code taxonomy

## Context

useInferenceRunner classifies errors once and passes the result to OutputTerminal and StatusPills; tests cover quota and cold-start cases.

## Decision

Derive display category from raw error fields, never HTTP status alone or translated strings. QUOTA_EXCEEDED remains quota even on HTTP 429. Print the code once and pass the classified value through unchanged.

## Consequences

Display components cannot disagree about an error, and quota ceilings are not mislabeled as ordinary rate limiting.

See [archived source comments](archive/source-comments/0441-playground-errors-use-one-raw-code-taxonomy.md).
