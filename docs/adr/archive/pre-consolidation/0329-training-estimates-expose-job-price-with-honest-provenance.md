---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0329-training-estimates-expose-job-price-with-honest-provenance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ac0214e60f10eca5ba3ddc7f6a906dba569a9418050b4dcca56862c6ee00895a
---

# Frontend ADR-0329: Training estimates expose job price with honest provenance

## Context

Customer-facing training estimates previously described handwritten throughput constants as measured results. The current API separates measured, derived, heuristic and quote provenance, while the buyer still declares only the job.

## Decision

Keep machine selection server-side and render only provenance-supported customer claims; heuristic output remains an estimate, and measured wording is allowed only for genuinely measured or explicitly negative statements.

## Consequences

Locale regressions fail the dedicated copy guard, and future measured claims require an evidence-backed allowlist entry rather than a relaxed rule.

See [archived source comments](archive/source-comments/0329-training-estimates-expose-job-price-with-honest-provenance.md).
