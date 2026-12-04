---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0173-framework-payloads-are-hand-written-where-no-schema-exists.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 400ea6c900b608d6e9552a91276accbc2c047e4471b5ffbf40676d8a99df92e0
---

# Frontend ADR-0173: Framework payloads are hand-written where no schema exists

## Context

The framework wire section of src/types/api.ts covers org members and API keys.

## Decision

Keep local shapes only for framework responses that OpenAPI summarizes without a publishable schema counterpart.

## Consequences

The console can type framework reads without pretending a generated key-set contract exists.

See [archived source comments](archive/source-comments/0173-framework-payloads-are-hand-written-where-no-schema-exists.md).
