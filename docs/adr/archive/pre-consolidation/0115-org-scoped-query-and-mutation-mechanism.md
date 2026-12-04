---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0115-org-scoped-query-and-mutation-mechanism.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b3c69771d7f00fb1a9f1510bfac7c03ffe9754f8cd4baf93cd941f48d249b77a
---

# Frontend ADR-0115: Org-scoped query and mutation mechanism

## Context

Organization-scoped reads and mutations repeat cache-key, enabled-state, org-injection, and polling mechanics across resource modules.

## Decision

Centralize the [domain, orgId, ...] key dialect, prefix invalidation, active-org injection, disabled/no-org behavior, and poll-until-terminal handling while leaving fetchers and state predicates with their owners.

## Consequences

Queries cannot cross tenant cache boundaries, mutations target the active org explicitly, and the helper remains acyclic and consistent with resource key factories.

See [archived source comments](archive/source-comments/0115-org-scoped-query-and-mutation-mechanism.md).
