---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0169-eval-leg-results-and-reports-expose-only-tenant-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 10bc97bd0218262e8f8a0d6a82cca3bb190b8fa959e3044aa1c2e441a5d4987b
---

# Frontend ADR-0169: Eval leg results and reports expose only tenant facts

## Context

Eval leg and report types refine generated optionality and retain legacy optional truncation.

## Decision

Show score and charged money without card or internal timing facts, keep leg charge nullable for run-level pricing, and leave truncated optional for older reports.

## Consequences

Reports render safely while legacy rows and run-level pricing do not acquire invented per-leg costs or truncation state.

See [archived source comments](archive/source-comments/0169-eval-leg-results-and-reports-expose-only-tenant-facts.md).
