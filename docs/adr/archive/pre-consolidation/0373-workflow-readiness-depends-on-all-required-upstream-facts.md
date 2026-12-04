---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0373-workflow-readiness-depends-on-all-required-upstream-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1eb56876525750442356c0fed3a7c8796c62cdd6774f2710a20c0dbc680e9e2e
---

# Frontend ADR-0373: Workflow readiness depends on all required upstream facts

## Context

WorkflowGrid combines hub and source-version readiness into workflow availability.

## Decision

Expose readiness only when all required upstream records and assets are available; upstream absence remains a blocked state rather than an inferred success.

## Consequences

Workflow actions cannot claim readiness on partial data and failures remain tied to the missing upstream resource.

See [archived source comments](archive/source-comments/0373-workflow-readiness-depends-on-all-required-upstream-facts.md).
