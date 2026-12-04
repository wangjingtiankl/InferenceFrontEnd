---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0309-datasets-use-content-addressed-blobs-and-irreversible-soft-deletion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: feea30708d6e89c297fdba77a9ceadaaec1dc9fb4ca39d18bb2c4778e4f8dabe
---

# Frontend ADR-0309: Datasets use content-addressed blobs and irreversible soft deletion

## Context

Dataset creation follows the model upload blob contract, optionally attributes consumption to a client project, and leads with the list while offering creation on demand. Existing jobs may still depend on a dataset after it leaves active selection.

## Decision

Project attribution is omitted when unattributed rather than sent as an empty string. Blobs are sha256-addressed and the manifest records the storage key blobs/{sha256}, not an external s3 URI. Empty lists open the create panel during render-derived state adjustment, and deletion is a soft delete that preserves existing job data while removing the dataset from lists and new pickers.

## Consequences

Training and eval must be able to resolve the manifest key directly, create payloads must not invent attribution, and because there is no restore route the delete action requires typed confirmation and honest copy about continued job access.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/datasets-delete.test.tsx:2`, `src/pages/datasets-delete.test.tsx:3`

```text
// a soft delete: existing jobs keep their data, while lists and new selections
// stop offering it. With no restore route, the page owes the typed DELETE gate.
```

### `src/pages/Datasets.tsx:53`, `src/pages/Datasets.tsx:54`, `src/pages/Datasets.tsx:60`, `src/pages/Datasets.tsx:61`, `src/pages/Datasets.tsx:69`, `src/pages/Datasets.tsx:70`, `src/pages/Datasets.tsx:71`

```text
// gh #199 — optional client-project attribution; '' means unattributed and
// the field is omitted from the create body (never sent as empty string).
// 列表为主任务：创建表单默认收起；空列表时自动展开给出明显入口
// 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
// 与模型上传同一 wire contract（§7.1）：sha256 内容寻址 blob。
// manifestUri 记为存储 key blobs/{sha256} —— 后端训练/eval 直接以它
// getFile，不是 s3:// 外部地址。
```
