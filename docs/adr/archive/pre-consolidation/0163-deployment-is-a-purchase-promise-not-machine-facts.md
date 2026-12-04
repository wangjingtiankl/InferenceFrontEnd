---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0163-deployment-is-a-purchase-promise-not-machine-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b36b5fcb4cdc0933ce224cf20ec1cd7db98fd7e29d324e1d7d27a3f375e78c9a
---

# Frontend ADR-0163: Deployment is a purchase promise, not machine facts

## Context

The tenant-facing Deployment type drops infrastructure fields and adds nullable reserved promise fields.

## Decision

Expose only the declared spec and reserved window the tenant bought; allow legacy rows to have neither promise field.

## Consequences

Historical packages render as legacy instead of fabricating a promise, and machine topology never crosses the tenant wire.

See [archived source comments](archive/source-comments/0163-deployment-is-a-purchase-promise-not-machine-facts.md).
