---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0319-model-deletion-is-final-while-adapter-lineage-follows-the-base.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9cba5bdbd68f3a02e7a67065993a712e88ebf62b7f9803e993e2a2df8c115b64
---

# Frontend ADR-0319: Model deletion is final while adapter lineage follows the base

## Context

Model detail combines soft deletion, validation polling, adapter-base selection, and lifecycle presentation. The platform retains deleted rows but publishes no restore route, and adapter detection is inherited from an admitted base version.

## Decision

Delete is hidden after deletion, uses typed tier-3 confirmation, invalidates the model list, detail, and versions, and returns the operator to the list because no deleted-model screen remains. Copy states that lists and pickers lose the row while live deployments continue through version rows. Adapter pickers offer only available detected parents, matching backend admission, and imported weights enter through ModelScope rather than a local upload affordance.

## Consequences

The console must not imply byte destruction, cascade deletion, or undo; a second delete must not be offered; validation polling must continue while data is undefined; and adapter lineage must come from wire lineage plus inherited detection rather than a client-invented fact.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/model-detail-delete.test.tsx:5`, `src/pages/model-detail-delete.test.tsx:6`, `src/pages/model-detail-delete.test.tsx:7`, `src/pages/model-detail-delete.test.tsx:8`, `src/pages/model-detail-delete.test.tsx:26`, `src/pages/model-detail-delete.test.tsx:27`, `src/pages/model-detail-delete.test.tsx:106`, `src/pages/model-detail-delete.test.tsx:175`, `src/pages/model-detail-delete.test.tsx:176`, `src/pages/model-detail-delete.test.tsx:186`

```text
// What the page owes: the control exists, it is TIER 3 (a typed DELETE — the
// backend keeps the row but publishes no restore route, so an undo would be a
// lie), and the copy states what the write actually does: the row leaves the
// lists, live deployments are untouched.
// Keys are echoed with their interpolation options so an assertion names the
// copy the console picked AND the name it put into it.
/** React tracks the input value itself — type through the native setter. */
// A deleted model appears in no list and answers no picker — the detail
// page it was on is not somewhere the operator goes next.
// Tier 3 names its token, and the gate is the token itself.
```

### `src/pages/ModelDetail.tsx:41`, `src/pages/ModelDetail.tsx:42`, `src/pages/ModelDetail.tsx:57`, `src/pages/ModelDetail.tsx:58`, `src/pages/ModelDetail.tsx:71`, `src/pages/ModelDetail.tsx:72`, `src/pages/ModelDetail.tsx:73`, `src/pages/ModelDetail.tsx:74`, `src/pages/ModelDetail.tsx:80`, `src/pages/ModelDetail.tsx:81`, `src/pages/ModelDetail.tsx:88`, `src/pages/ModelDetail.tsx:89`, `src/pages/ModelDetail.tsx:104`, `src/pages/ModelDetail.tsx:105`, `src/pages/ModelDetail.tsx:106`, `src/pages/ModelDetail.tsx:107`, `src/pages/ModelDetail.tsx:144`, `src/pages/ModelDetail.tsx:145`, `src/pages/ModelDetail.tsx:218`, `src/pages/ModelDetail.tsx:251`, `src/pages/ModelDetail.tsx:308`

```text
// gh #79 — the delete dialog. Soft-deleting has no restore route in the
// platform, so it sits behind a typed token rather than a plain confirm.
// Polls every 2s while the fetched version is still missing/validating — note
// this keeps polling when data is undefined (unlike the other pollWhile sites).
// not be taken out of the lists at all. It is a SOFT delete: the row flips
// to `deleted`, drops out of the model list and every picker, and nothing
// else is touched — a deployment already serving off one of its versions
// reads the version row, not the model row, so it keeps running.
// One prefix invalidates everything the row feeds: the list it drops
// out of, this detail, and the versions under it.
// The console has no screen for a deleted model — it appears in no
// list — so the honest landing page after a delete is the list.
// The elapsed clock is derived: it only means something while validating, and
// it restarts from zero each time validation starts. Adjusting the state
// during render (React's "reset when a source changes" idiom) restarts it in
// the same commit instead of a render behind.
// Adapter bases (ADR-0045): this model's available versions carrying a
// detectionResult — the backend requires an available, detected parent.
/* 无 flex-1：与 DeploymentDetail 同模式 — 标题按内容宽度参与 flex-wrap，
                手机上整块换行而不是被 shrink-0 的徽章/按钮挤成逐字竖排 */
/* gh #79 — 删除模型. Hidden once the row is already deleted: the
                delete is idempotent server-side, but offering it again on a row
                the lists no longer show only invites a second, pointless
                irreversible click. */
/* gh #79 — tier 3: the backend keeps the row but publishes no restore
          route, so from the console a delete is final. The description states
          what the platform actually does (a list/picker removal, no cascade to
          live deployments) instead of implying the bytes were destroyed. */
```

### `src/pages/models-adr0045.test.tsx:1`, `src/pages/models-adr0045.test.tsx:2`, `src/pages/models-adr0045.test.tsx:3`, `src/pages/models-adr0045.test.tsx:4`, `src/pages/models-adr0045.test.tsx:158`, `src/pages/models-adr0045.test.tsx:159`, `src/pages/models-adr0045.test.tsx:160`

```text
// ADR-0045 model surfaces — the Models page's only create path is the
// ModelScope import (no weight-upload affordance remains), and ModelDetail
// renders the upload-adapter panel seam plus the version lineage badge
// (adapter rows name their parent base version). Rendered through the console's
// base picker offers this model's available, detected versions (backend
// T1.2 admission rule — adapter versions inherit detection, so they qualify
// as parents exactly as the backend would admit them)
```
