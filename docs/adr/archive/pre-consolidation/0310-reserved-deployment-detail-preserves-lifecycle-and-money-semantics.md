---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0310-reserved-deployment-detail-preserves-lifecycle-and-money-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fb7cba6ffa2e32f1366b5a03f2ee89477a6f35869b89b7722314e3be6d56b00e
---

# Frontend ADR-0310: Reserved deployment detail preserves lifecycle and money semantics

## Context

The detail route coordinates org guarding, deployment and timeline reads, reserved renewal, terminal release, durable failure facts, and server-provided endpoint links. Tests pin the refusal, release, and hard-delete fallback contracts.

## Decision

All hooks run before the org guard can block rendering. Only a detail 404 opens the durable failure fallback; auth and server failures keep their own meaning. Renewal is compare-and-swap on the observed reservedUntil and a no-measurement refusal is a non-retryable verdict while the endpoint keeps serving. Release is terminal and tier 3, with reversal copy determined by the row state rather than a console-computed amount. Promise and price views omit machines, and endpoint URLs allow only http(s).

## Consequences

Stale renewal views must refetch on 409 instead of double-extending, failed rows must not offer release, no undo may be implied, durable failure explanations must survive row deletion, unsafe URL schemes must degrade to inert text, and lifecycle and polling-status displays must remain distinct.

See [archived source comments](archive/source-comments/0310-reserved-deployment-detail-preserves-lifecycle-and-money-semantics.md).
