---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0355-the-wizard-owns-steps-while-the-reserved-hook-owns-quote-lifecycle.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 990ec295b2c78984d36ba022a739835b83e3902d7d2f81f9a44e50a125739740
---

# Frontend ADR-0355: The wizard owns steps while the reserved hook owns quote lifecycle

## Context

Menu, declaration, quote and counterfactual state form one concern, while model/version selection controls wizard navigation. A quote is valid for exactly one model and version.

## Decision

Keep reserved orchestration in useReservedPath and invalidate the quote whenever model or version changes.

## Consequences

The step machine stays separate from pricing state and a stale handle cannot survive a model/version switch.

See [archived source comments](archive/source-comments/0355-the-wizard-owns-steps-while-the-reserved-hook-owns-quote-lifecycle.md).
