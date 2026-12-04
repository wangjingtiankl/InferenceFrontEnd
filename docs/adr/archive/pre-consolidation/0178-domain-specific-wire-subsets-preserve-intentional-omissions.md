---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0178-domain-specific-wire-subsets-preserve-intentional-omissions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9ae1c7fd3bd6cbc1a719abde76dde02f3c48a5b93ba9d635665154edd3b27b8d
---

# Frontend ADR-0178: Domain-specific wire subsets preserve intentional omissions

## Context

Project, balance, audit, and notification assertions in src/types/wire-contract.ts.

## Decision

Allow project total to be ignored, keep retired balance debt fields spec-only, preserve nullable balance rows, expose cursor-dependent audit totals, and compare notification count payloads after envelope peeling.

## Consequences

Additive or retired fields do not break the build, while each domain-specific wire invariant remains pinned.

See [archived source comments](archive/source-comments/0178-domain-specific-wire-subsets-preserve-intentional-omissions.md).
