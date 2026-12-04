---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0198-projects-are-attribution-labels-not-platform-users.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 87d84392921b5325aa8fde46d2a08a50c8bba9b1a44d03de25e85bdce3e96813
---

# Frontend ADR-0198: Projects are attribution labels, not platform users

## Context

The projects resource covers client attribution, archival, usage, statements, and delivery packaging.

## Decision

Keep the end client out of the user model, reject new attribution or delivery work on archived projects, exclude org-level storage from project usage, define spend-line identity, and omit org and internal identifiers from white-label statements and exports.

## Consequences

Client work can be reconciled and delivered without creating shadow users or leaking internal tenancy details.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/projects.ts:2`, `src/lib/resources/projects.ts:3`, `src/lib/resources/projects.ts:4`, `src/lib/resources/projects.ts:5`, `src/lib/resources/projects.ts:6`, `src/lib/resources/projects.ts:7`, `src/lib/resources/projects.ts:69`, `src/lib/resources/projects.ts:84`, `src/lib/resources/projects.ts:91`, `src/lib/resources/projects.ts:100`, `src/lib/resources/projects.ts:111`, `src/lib/resources/projects.ts:128`

```text
// The delivery workbench's client dimension (gh #199 slice 1): the end client
// never becomes a platform user — a project is the org-owned attribution label
// every workload (dataset/training/eval/reserved deployment) can stamp at
// create, and the settlement ledgers roll its spend up under
// GET /projects/:projectId/usage. Deliveries package endpoint/report/version/
// adapter refs into a white-label manifest the studio hands to the client.
/** PATCH /projects/:projectId — rename / relabel / archive. Archived stops
 *  NEW attribution (workload creates + deliveries refuse it, 409); reads stay
 *  open. There is no un-archive — status only moves active → archived. */
/** GET /projects/:projectId/usage — spend rollup over the settlement ledgers:
 *  metered inference/training/eval card-hour charges + reserved-endpoint
 *  purchase/renew debits. Storage drawdowns are org-level and never appear. */
/** GET /projects/:projectId/usage/lines — the row-level charge lines behind
 *  the rollup (gh #199 slice B1); they always foot to it. `refId` is the
 *  workload entity recovered from the metering key (null for the hashed
 *  reserved-purchase key); `refLabel` is the endpoint name where the entity
 *  carries one. */
/** GET /projects/:projectId/statement — the white-label reconciliation
 *  markdown (summary + line items; no orgId). Raw text body, .md download. */
/** POST /projects/:projectId/deliveries — package a delivery manifest. Each ref
 *  must resolve in the org; an entity attributed to a DIFFERENT project is
 *  refused (400 projects.DELIVERY_ITEM_INVALID); an adapter ref must be a
 *  fine_tune version; an archived project refuses packaging (409
 *  projects.PROJECT_ARCHIVED). */
/** GET /projects/:projectId/deliveries/:deliveryId/export — the white-label
 *  markdown handover (no orgId, no platform-internal identifiers). Returns the
 *  raw text body; the caller turns it into a .md download like eval export. */
```
