---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0543-cross-org-not-found-and-active-project-attribution-share-one-contract.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a8fb7892721c0e5e9963eca5cd4e315476134ded6c85ec9274608d35664b36d2
---

# Frontend ADR-0543: Cross-org not-found and active-project attribution share one contract

## Context

Resource helpers hide foreign rows and unify attribution.

## Decision

Cross-org uses missing-row 404. Active project is 404 for missing/foreign, 409 archived, otherwise returned for stamping; null means response already written.

## Consequences

Attribution cannot cross orgs or target archived projects.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/util.ts:186`, `mock/handlers/util.ts:190`

```text
// Cross-org access is invisible: same 404 shape as a missing entity (§3).
/** gh #199 — the ONE attribution gate, mirrors the backend's
 *  requireActiveProject: missing/foreign → 404 PROJECT_NOT_FOUND; archived →
 *  409 PROJECT_ARCHIVED. Returns the project for stamping; null means the ctx
 *  already answered. */
```
