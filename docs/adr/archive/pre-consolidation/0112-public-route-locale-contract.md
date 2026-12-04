---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0112-public-route-locale-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 253439976e5ddd03a78c80515253db06ef5c87f38963f61b1c82855c3013d4f1
---

# Frontend ADR-0112: Public route locale contract

## Context

Public pages have localized /en variants, while console language remains a user preference.

## Decision

Maintain one public-path registry, derive URL language and localized public targets from it, and leave console targets unchanged.

## Consequences

Auth gates, public links, hreflang behavior, and language switching agree on which routes are public and when /en is required.

See [archived source comments](archive/source-comments/0112-public-route-locale-contract.md).
