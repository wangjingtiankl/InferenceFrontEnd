---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0196-model-deletion-and-adapter-creation-are-explicit.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a4e0a5ff72e68daf8c3eec75f315da3b5d024e86bac53a5abf3c391c26a4b762
---

# Frontend ADR-0196: Model deletion and adapter creation are explicit

## Context

The models resource and its wire-contract test cover soft deletion and BYO adapters.

## Decision

Treat delete as a soft lifecycle change with no restore route, keep list and detail semantics distinct, and allow tenant adapter creation only through the blobs path with inherited base detection while weight-file creation remains operator-only.

## Consequences

The UI cannot promise an undo, adapters cannot be treated as directly detectable manifests, and tenants cannot call operator-only creation paths.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/resources/models.test.ts:1`, `src/lib/resources/models.test.ts:2`, `src/lib/resources/models.test.ts:3`, `src/lib/resources/models.test.ts:4`, `src/lib/resources/models.test.ts:5`, `src/lib/resources/models.test.ts:6`

```text
// models resource — createAdapterVersion wire contract (ADR-0045): the ONLY
// tenant blobs path on POST /models/:m/versions. Body must carry
// {blobs, lineageType:'fine_tune', parentVersionId} (tag optional) and the
// fetcher digs .version from the peeled payload. Plus deleteModel (gh #79):
// the soft-delete call, whose {deleted:true} body carries nothing the caller
// needs — the list refresh is what shows the result.
```

### `src/lib/resources/models.ts:21`, `src/lib/resources/models.ts:46`, `src/lib/resources/models.ts:47`, `src/lib/resources/models.ts:48`, `src/lib/resources/models.ts:49`, `src/lib/resources/models.ts:50`, `src/lib/resources/models.ts:51`, `src/lib/resources/models.ts:64`, `src/lib/resources/models.ts:65`, `src/lib/resources/models.ts:66`, `src/lib/resources/models.ts:67`, `src/lib/resources/models.ts:68`, `src/lib/resources/models.ts:69`, `src/lib/resources/models.ts:72`

```text
/** DELETE /models/:id — the soft-delete verdict (gh #79). `deleted: true` and
 *  nothing else: the row leaves the list, the detail read still answers it. */
// DELETE /models/:id — 下架模型 (backend `deleteModel`: the row's lifecycleState
// moves to `deleted`). It is a SOFT delete, and there is no restore route in the
// console, so from the tenant's seat nothing undoes it. Two facts the pages must
// not overstate: the LIST drops the row (`ne(lifecycleState,'deleted')`), the
// DETAIL read still answers it, and deployments already running on it are not
// touched by this write.
// BYO-adapter version create (ADR-0045): the only tenant blobs path left on
// POST /models/:m/versions. The adapter version lands `available` under the
// BASE model row with the parent's detectionResult copied by the backend
// (adapter manifests hold only safetensors — detection cannot run on them).
// Weight-file/manifest creation is operator-only now (403
// model-registry.OPERATOR_ONLY) and has no console caller.
/** Parent = an `available` version of THIS model carrying a detectionResult. */
```
