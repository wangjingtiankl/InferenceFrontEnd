---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0191-deployment-lifecycle-keeps-reserved-and-metered-boundaries-explicit.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ea491f9ad5d6bca69f9d4b0124f646e198d01a7ccad6d67ad41ed0a4a480a2a9
---

# Frontend ADR-0191: Deployment lifecycle keeps reserved and metered boundaries explicit

## Context

The deployment resource covers list keys, release, reserved menus, eligibility, failure, start, and deletion.

## Decision

Use distinct state-count keys, key reserved menus by model version, gate operator-only billing surfaces on metered eligibility, retain durable failure facts, avoid a second start after reserved purchase, and state rather than compute server-owned refund rules.

## Consequences

Cache entries cannot collide, tenants cannot see unavailable operator actions, and reserved purchase remains a single bring-up request.

See [archived source comments](archive/source-comments/0191-deployment-lifecycle-keeps-reserved-and-metered-boundaries-explicit.md).
