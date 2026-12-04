---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0190-list-totals-are-filtered-org-counts-not-page-caps.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1354f306f915f7a29f1ce1c875fdadb6d0079f9da2205f944a4e6736fa0d5949
---

# Frontend ADR-0190: List totals are filtered org counts, not page caps

## Context

Dataset, deployment, eval, model, and training list resources share the same total rule.

## Decision

Treat total as the full count honoring the current org and filters, independent of the requested limit.

## Consequences

Pages can display the real result count without interpreting the page size as the total.

See [archived source comments](archive/source-comments/0190-list-totals-are-filtered-org-counts-not-page-caps.md).
