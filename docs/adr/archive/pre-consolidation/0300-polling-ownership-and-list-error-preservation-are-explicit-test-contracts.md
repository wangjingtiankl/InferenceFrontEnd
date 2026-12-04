---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0300-polling-ownership-and-list-error-preservation-are-explicit-test-contracts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 70b4e277026498600b0b06b42d01705a177d4168439f87a5c092bd2037213e21
---

# Frontend ADR-0300: Polling ownership and list-error preservation are explicit test contracts

## Context

Counts and list rows may come from different resource endpoints but share query policy.

## Decision

Drive background polling from the polling resource, exclude the online-only list resource, and keep row data and query error state separate.

## Consequences

Heads-up counts refresh independently without invalidating list presentation or turning a partial list failure into an empty list.

See [archived source comments](archive/source-comments/0300-polling-ownership-and-list-error-preservation-are-explicit-test-contracts.md).
