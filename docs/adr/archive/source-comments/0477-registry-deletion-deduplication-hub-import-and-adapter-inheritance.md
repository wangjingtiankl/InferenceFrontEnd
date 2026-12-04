---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0477-registry-deletion-deduplication-hub-import-and-adapter-inheritance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d0230b5728f63900a91e9e5f99120f0a630d1b47a93daea78d26cf416df61588
---

# Frontend ADR-0477: Registry deletion deduplication hub import and adapter inheritance

## Context

Registry tests pin backend deletion, filtering, artifact, hub-import, and adapter-version semantics.

## Decision

Soft-deleted models remain addressable by id while lists filter them; delete is idempotent and org-scoped. Invalid state filters fail with 400. Blob signing is write-once. Base weights enter as hub links, adapters use the single fine_tune body, inherit detection and its original timestamp, and require a valid available detected parent. Hub training needs detection but no staged weight copy. Tenant offerings omit provider and price internals; retired metered sizing routes stay absent.

## Consequences

Mock behavior matches the backend registry rather than reviving removed routes or inventing a second contract.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/contract-deploy.test.ts:61`, `mock/contract-deploy.test.ts:62`, `mock/contract-deploy.test.ts:63`, `mock/contract-deploy.test.ts:64`

```text
// Demo trigger: a model named *soldout* maps NO_CAPACITY to queuing — no row.
// ADR-0051: a base weight enters as a hub link, and the IMPORT route is
// what creates a model together with its detected version (the version
// route only accepts a fine_tune adapter on an existing base).
```

### `mock/contract-registry.test.ts:49`, `mock/contract-registry.test.ts:50`, `mock/contract-registry.test.ts:51`, `mock/contract-registry.test.ts:59`, `mock/contract-registry.test.ts:60`, `mock/contract-registry.test.ts:131`, `mock/contract-registry.test.ts:132`, `mock/contract-registry.test.ts:145`, `mock/contract-registry.test.ts:159`, `mock/contract-registry.test.ts:160`, `mock/contract-registry.test.ts:170`, `mock/contract-registry.test.ts:171`, `mock/contract-registry.test.ts:172`, `mock/contract-registry.test.ts:173`, `mock/contract-registry.test.ts:201`, `mock/contract-registry.test.ts:202`, `mock/contract-registry.test.ts:312`, `mock/contract-registry.test.ts:313`, `mock/contract-registry.test.ts:314`, `mock/contract-registry.test.ts:327`, `mock/contract-registry.test.ts:328`, `mock/contract-registry.test.ts:329`, `mock/contract-registry.test.ts:330`, `mock/contract-registry.test.ts:347`, `mock/contract-registry.test.ts:348`, `mock/contract-registry.test.ts:352`, `mock/contract-registry.test.ts:353`, `mock/contract-registry.test.ts:366`, `mock/contract-registry.test.ts:367`, `mock/contract-registry.test.ts:433`, `mock/contract-registry.test.ts:434`

```text
// Parity with the backend, which is the whole point of the soft delete:
// getModel() and listVersions() both gate on an UNFILTERED read, so a
// deleted model stays addressable by id (only the list filters). The mock
// Idempotent like the backend's predicate-free UPDATE, and org-scoped: an
// unknown id is the same 404 shape as a foreign one.
// The deployments list honors ?state= too — total follows the FILTER (the
// per-state count probe reads that total), and limit never caps it.
// An unknown enum value is a PARSE failure → 400, never a silent empty page.
// Tenant-wire offerings carry {spec, preemptible} only — no providerId, no
// pricePerGpuHour (upstream confidentiality).
// The metered sizing routes are GONE from the mock: the console's deploy
// path is reserved-only, so it never sizes a machine and never asks for a
// monthly card-hour quote. The serverless estimate is a tenant-visible
// surface and keeps its own contract (mock/contract-deploy.test.ts).
// Write-once dedup (audit A1): a stored blob gets no new signed URL —
// single-shot and multipart init both answer exists:true with null handles.
// Base weights enter as hub links, never as uploads — so the version route
// has exactly ONE legal body, and the old manifestUri shape is a schema
// 400 for every session (the operator escape hatch went with it).
// …then sends exactly this body (ModelDetail.handleUploadAdapter): the
// adapter version lands under the base model row, `available`, with the
// parent's detectionResult copied verbatim (detection cannot run on an
// adapter manifest) and parentVersionId persisted.
// The inherited fact keeps the BASE's date — a copy never stamps the copy
// time (the backend's rule, gh #249).
// fine_tune without a parent → 422; a parent that is not an available,
// detected version of the same model → 422 (model-registry.INVALID_BASE_VERSION).
// Neither leg → 400; an unknown blob means the upload leg never ran → 404,
// mirroring the backend's assemble-from-storage semantics.
// gh #198 的取回出口。断的是「前端那份手写类型（resources/artifacts 的 VersionFile/List）
// 与 mock 服务端的 manifest 派生一致」，不是复刻后端 —— 后端契约在 openapi.yaml 的 /files 段。
```

### `mock/contract-reserved.test.ts:526`, `mock/contract-reserved.test.ts:527`, `mock/contract-reserved.test.ts:528`

```text
// The deploy path is reserved-only: the console never sizes a machine and
// never asks for a monthly card-hour quote. The only sizing route left is
// the serverless estimate — a tenant-visible surface.
```

### `mock/machines.ts:126`, `mock/machines.ts:127`

```text
// The derived version inherits the base's fact — and its DATE (a copy never
// stamps the copy time).
```

### `mock/rows.ts:81`, `mock/rows.ts:88`, `mock/rows.ts:352`, `mock/rows.ts:353`

```text
/** The FACT's own date (wire `detectedAt`, gh #249) — an inherited copy carries the
   *  parent's date (never the copy time); a legacy row has none. */
/** Provenance (ADR-0026): 'hub' = imported from a model hub; default 'upload'. */
// Multipart upload session (artifact-storage multipart/*). Parts are keyed
// `${uploadId}:${partNumber}` in mpuParts; both maps are cleared on complete/abort.
```

### `mock/seed/registry.ts:103`, `mock/seed/registry.ts:104`, `mock/seed/registry.ts:105`, `mock/seed/registry.ts:106`, `mock/seed/registry.ts:156`, `mock/seed/registry.ts:157`, `mock/seed/registry.ts:158`, `mock/seed/registry.ts:159`, `mock/seed/registry.ts:160`

```text
// Hub-sourced model (ADR-0026) — two hub-referenced versions (ADR-0051: the
// weights stay on the hub, we keep no copy). v1 is the model's default (the
// deployment runs it); v2 is the base a training job starts from — which
// proves gh #198: a hub base trains with no staging step.
// The hub import runs the SAME detection pipeline as an upload, so the row
// carries a parameter count — "unstaged" is about the WEIGHTS' storage
// (no platform copy), not about detection. A base with no usable parameter
// count is a 400 (training-lifecycle.BASE_MODEL_OUT_OF_SCOPE), so this
// row has to be detected for the gh #198 demo to be the backend's shape.
```

### `mock/seed/training.ts:108`, `mock/seed/training.ts:109`

```text
// The derived version inherits the BASE's fact — and the base's fact DATE
// (never the copy time), exactly like the backend's inheritance rule.
```
