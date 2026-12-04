---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0482-project-attribution-and-delivery-manifests.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4e7a904d3622b1957b2eb3305a5a1029862ba080fc092b57cbc081b1c525aa8a
---

# Frontend ADR-0482: Project attribution and delivery manifests

## Context

Projects add an org-owned client attribution dimension to workloads, charges, and deliverables.

## Decision

Foreign projects are invisible. Archived projects remain readable but reject new attribution. Usage rollups include attributable settlement debits, exclude storage debits and credits, and order newest first. Delivery manifests reference endpoints, reports, versions, and adapters for white-label export. Checkout trades carry orderId so reconciliation settles the order rather than the wallet.

## Consequences

Client attribution cannot cross orgs or mutate archived projects, and packaged deliverables retain resolvable references.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-projects.test.ts:1`, `mock/contract-projects.test.ts:2`, `mock/contract-projects.test.ts:3`, `mock/contract-projects.test.ts:4`, `mock/contract-projects.test.ts:5`, `mock/contract-projects.test.ts:47`, `mock/contract-projects.test.ts:137`, `mock/contract-projects.test.ts:139`, `mock/contract-projects.test.ts:240`

```text
// Contract tests (gh #199 slice 1 — client projects + order checkout): the
// mock's /projects CRUD, usage rollup, delivery manifest/export, workload
// attribution gate, /billing/order-checkout and the invoice-requests orderId
// path must survive the frontend's own envelope peel and mirror the backend's
// wire semantics (foreign = same 404; archived = 409 on NEW attribution only).
// A project under a second org is invisible to ORG.
// A storage debit with a project stamp stays OUT (same scope as rollup).
// A credit never appears as a charge line.
// The trade carries orderId — the field that routes the sweep's order branch.
```

### `mock/rows.ts:583`, `mock/rows.ts:584`, `mock/rows.ts:585`, `mock/rows.ts:597`, `mock/rows.ts:598`, `mock/rows.ts:599`

```text
// projects mirror (gh #199 slice 1) — the delivery workbench's client
// dimension: an org-owned attribution label (the end client never logs in).
// 'active' takes new attribution; 'archived' refuses it (409) but stays readable.
// project_deliveries mirror — a packaged handover manifest. Items ref
// endpoints (deployments), reports (eval runs), versions and fine_tune
// adapters (model versions); export renders the white-label markdown.
```
