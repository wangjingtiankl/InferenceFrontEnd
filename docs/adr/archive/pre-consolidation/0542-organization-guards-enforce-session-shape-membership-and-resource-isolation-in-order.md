---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0542-organization-guards-enforce-session-shape-membership-and-resource-isolation-in-order.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c0a416c916c385bec168793a1e53d4bcde2a0517276631ede802e852e48f635e
---

# Frontend ADR-0542: Organization guards enforce session, shape, membership, and resource isolation in order

## Context

Direct test dispatch must answer like backend org guards.

## Decision

Session first: anonymous 401 before shape/membership. Query orgId wins; missing/malformed is 400; UUID hex shape precedes membership (version/variant bits deliberately ignored). Unknown/foreign membership is 403; another org resource is 404. Path guard defers anonymous to route auth, validates shape before membership, and distinguishes caller 403 from target 404.

## Consequences

Dispatch cannot bypass auth, ordering is stable, and identifiers do not leak existence.

See [archived source comments](archive/source-comments/0542-organization-guards-enforce-session-shape-membership-and-resource-isolation-in-order.md).
