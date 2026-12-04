---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0523-deployment-list-validation-metered-eligibility-and-create-authorization-match-the-backen.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 753b4f2b2b33e4c67aaf9e584e1c2ee246bde91589444400306454e19e7a938f
---

# Frontend ADR-0523: Deployment list validation, metered eligibility, and create authorization match the backend

## Context

Eligibility hides an operator-only action; metered create remains an operator tool.

## Decision

Unknown state is 400, not empty. Eligibility is a user-level roster flag and requires auth. Metered create refuses non-operators with deployment-lifecycle.OPERATOR_ONLY.

## Consequences

Tenants do not see impossible submits and direct calls cannot bypass roster gating.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/registry/deployments.ts:108`, `mock/handlers/registry/deployments.ts:109`, `mock/handlers/registry/deployments.ts:123`, `mock/handlers/registry/deployments.ts:124`, `mock/handlers/registry/deployments.ts:125`, `mock/handlers/registry/deployments.ts:126`, `mock/handlers/registry/deployments.ts:132`, `mock/handlers/registry/deployments.ts:133`, `mock/handlers/registry/deployments.ts:144`, `mock/handlers/registry/deployments.ts:145`, `mock/handlers/registry/deployments.ts:146`, `mock/handlers/registry/deployments.ts:147`

```text
// Backend parity: an unknown enum value is a PARSE failure → 400, never a
// silent "no rows" (the training/jobs list answers the same way).
// GET /deployments/metered-eligibility — ADR-0041 UI affordance: consoles
// read this to hide the metered option instead of hitting the roster 403
// at submit. The flag is USER-level and platform-wide: the SAME roster
// that gates /admin/* (backend: operatorIds.has(user.id)).
// Backend middleware stack: [resolveOrg, requireUser] — an anonymous
// caller is refused before the flag is read.
// ADR-0041: a metered create is operator-roster-gated
// (`requireMeteredOperator` → 403 deployment-lifecycle.OPERATOR_ONLY). The
// console's deploy path is reserved-only, so this surface is an operator
// tool — a tenant session must be refused here, exactly like the backend.
```
