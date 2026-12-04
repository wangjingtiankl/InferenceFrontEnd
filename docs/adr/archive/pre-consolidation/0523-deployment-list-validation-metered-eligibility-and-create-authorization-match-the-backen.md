---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0523-deployment-list-validation-metered-eligibility-and-create-authorization-match-the-backen.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9b59c8e3cc643a90cd060e1d6e7dcb30e0d438ea79d459a2d16115e29f7104a6
---

# Frontend ADR-0523: Deployment list validation, metered eligibility, and create authorization match the backend

## Context

Eligibility hides an operator-only action; metered create remains an operator tool.

## Decision

Unknown state is 400, not empty. Eligibility is a user-level roster flag and requires auth. Metered create refuses non-operators with deployment-lifecycle.OPERATOR_ONLY.

## Consequences

Tenants do not see impossible submits and direct calls cannot bypass roster gating.

See [archived source comments](archive/source-comments/0523-deployment-list-validation-metered-eligibility-and-create-authorization-match-the-backen.md).
