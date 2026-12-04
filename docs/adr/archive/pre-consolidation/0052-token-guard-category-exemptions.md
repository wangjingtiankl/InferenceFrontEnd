---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0052-token-guard-category-exemptions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d816450e809667a0e4076ed8b7896d7199b1ac3410f5da9b03169601ef2708dd
---

# Frontend ADR-0052: Token-guard category exemptions

## Context

Some JSON and serialized values are legitimate payload, persistence or non-JSX output rather than JSX debt.

## Decision

Apply narrow per-category exemptions for canonical viewers, API serialization, localStorage and Playground output while requiring proper JSX display.

## Consequences

Broad exemptions hide real debt; narrow ones reject legitimate data handling.

See [archived source comments](archive/source-comments/0052-token-guard-category-exemptions.md).
