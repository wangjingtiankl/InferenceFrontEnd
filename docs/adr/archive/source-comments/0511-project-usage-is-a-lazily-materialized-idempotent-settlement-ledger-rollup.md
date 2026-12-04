---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0511-project-usage-is-a-lazily-materialized-idempotent-settlement-ledger-rollup.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c42b48d20ad822321008ae23e370df8ebe94aeb1f4ac5fc34c1a4d026da0ba4d
---

# Frontend ADR-0511: Project usage is a lazily materialized, idempotent settlement-ledger rollup

## Context

Projects attribute inference, terminal training, completed eval and reserved spend; storage stays org-level.

## Decision

Foreign is 404 and archived refuses new attribution/packaging with 409 but remains readable. One active-project gate stamps workloads. Debits mint once with deterministic keys; only terminal workloads mint so accruing work is not under-frozen. Four meters foot to lines, labels re-resolve, deleted entities fall back to ids.

## Consequences

Usage has production ledger shape without double billing and exports survive source deletion.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/mlops/projects.ts:1`, `mock/handlers/mlops/projects.ts:2`, `mock/handlers/mlops/projects.ts:3`, `mock/handlers/mlops/projects.ts:4`, `mock/handlers/mlops/projects.ts:5`, `mock/handlers/mlops/projects.ts:7`, `mock/handlers/mlops/projects.ts:8`, `mock/handlers/mlops/projects.ts:9`, `mock/handlers/mlops/projects.ts:15`, `mock/handlers/mlops/projects.ts:47`, `mock/handlers/mlops/projects.ts:55`, `mock/handlers/mlops/projects.ts:62`, `mock/handlers/mlops/projects.ts:65`, `mock/handlers/mlops/projects.ts:108`, `mock/handlers/mlops/projects.ts:208`, `mock/handlers/mlops/projects.ts:209`, `mock/handlers/mlops/projects.ts:210`, `mock/handlers/mlops/projects.ts:211`, `mock/handlers/mlops/projects.ts:212`, `mock/handlers/mlops/projects.ts:213`

```text
// Client projects (gh #199 slice 1) — /projects CRUD, usage rollup over the
// balance-ledger debits, delivery manifests + white-label export. Wire parity
// with src/modules/projects: foreign-org is the same 404 as missing (no
// existence leak); archived refuses NEW attribution/packaging (409) but stays
// readable; usage sums debits by meterKey (storage is org-level, never here).
// The workload handlers (datasets/training/eval/deployments) stamp `projectId`
// at create via `requireActiveProject` in ../util — ONE shared attribution gate
// mirroring the gate the backend enforces per module.
/** Materialize this project's settlement-ledger debits once per source row
 *  (idempotency key = `proj-usage:<meter>:<refId>`) so the usage rollup reads
 *  the same durable-ledger shape the backend's sumProjectSpend sums.
 *  Only terminal workloads mint — a still-running job keeps accruing and a
 *  minted entry must never under-freeze it. */
// Training — terminal jobs only; elapsed × cards × the card's per-second rate.
// Eval — completed runs bill the legs that ran (same basis as /billing/eval/charges).
/** The four meters the project rollup sums — lines must foot to it. */
/** The project's charge lines — mint the ledger lazily (same as /usage),
 *  then read every project debit back out. `refId` recovers from the mock's
 *  own key shapes (`proj-usage:{meter}:{ref}` minted here,
 *  `reserved-purchase:{dep}` written by the reserved purchase,
 *  `reserved-endpoint-renew:{dep}:{base}` written by its renewal, and any
 *  caller-keyed debit keeps its tail field). Labels resolve to the
 *  deployment name where the ref is a deployment — the real backend does
 *  the same via its injected refs; jobs/runs stay bare ids. */
/** Resolve an item ref to a human label for the export; deleted rows fall
 *  back to the bare id (same re-resolve-at-export semantics as the backend). */
// Usage rollup — the settlement-ledger view. Mirror of sumProjectSpend:
// reads DEBIT entries by meterKey×projectId (storage never lands here).
// The mock materializes the same ledger the real settlement writes —
// lazy-mints the metered debits (inference lines / completed training /
// completed eval) with deterministic idempotency keys, while the prepaid
// reserved draw is written at purchase in registry/deployments.
```
