---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0451-training-submission-and-summaries-never-name-machine-type-or-count.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: bbc9fbdd5a2c748b6871cb51b70064503affc1f0454d6fd34e05665ec750a44b
---

# Frontend ADR-0451: Training submission and summaries never name machine type or count

## Context

JobForm, JobList, and useJobActions construct or summarize training jobs.

## Decision

Name the job through base model, version, dataset, method, and optional project only. Keep GPU type/count out of submit bodies and public-facing summaries.

## Consequences

Training remains compliant with the no-machine-details contract across form, API, and list surfaces.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/training/JobForm.tsx:92`, `src/pages/training/JobForm.tsx:349`

```text
// 折叠摘要行 — mono 可截断；第 3 步只写方法（机器由平台选，不在租户面上）
/* 提交 — 步内通栏；机器由平台按作业选定，租户不选 */
```

### `src/pages/training/JobList.tsx:122`, `src/pages/training/JobList.tsx:123`

```text
// ADR-0052 §the training face: the row carries the tenant's own
// number (the locked price), never the card the platform picked.
```

### `src/pages/training/useJobActions.test.tsx:49`, `src/pages/training/useJobActions.test.tsx:50`, `src/pages/training/useJobActions.test.tsx:77`

```text
// ADR-0052 §the training face: the tenant submits the JOB — no card, no
// card count. The platform derives the machine.
// The machine is the platform's — the request names no card.
```

### `src/pages/training/useJobActions.ts:67`, `src/pages/training/useJobActions.ts:68`

```text
// ADR-0052 §the training face: the body names the JOB — the machine is
// the platform's (the card is derived server-side, never sent).
```
