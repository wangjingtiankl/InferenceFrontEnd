---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0059-production-flags-are-centralized-in-release-code.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 53597ecdf73604d76ba7eb1d26a30f76abe51a06c79d19f4f1d43c1634995bf4
---

# Frontend ADR-0059: Production flags are centralized in release code

## Context

Ad hoc CLI production flags are easy to forget and create unreviewed drift.

## Decision

Keep the prod build flag list in source-controlled release code.

## Consequences

Every production flag has an owner; one-off overrides should not become de facto configuration.

See [archived source comments](archive/source-comments/0059-production-flags-are-centralized-in-release-code.md).
