---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0161-model-provenance-has-explicit-wire-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 173d5f13f8777b296008c73f34329394d0b18cd1bb2b2275ed22bdac70c3278b
---

# Frontend ADR-0161: Model provenance has explicit wire semantics

## Context

ModelVersion provenance, lineage nullability, and hub identity fields.

## Decision

Preserve nullable lineage for plain uploads, default provenance to upload, and encode hub identity as repoId@revision.

## Consequences

The UI can distinguish imported and uploaded versions without guessing from absent fields.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:59`, `src/types/api.ts:64`, `src/types/api.ts:69`, `src/types/api.ts:71`

```text
/**
   * 事实自己的日期（gh #249）—— 事实本身是哪天定的：继承来的那份带着 base 的日期，
   * 重解析盖上它自己那次的日期；legacy 行与没有事实的行是 null。
   */
/** Wire is nullable (plain uploads carry no lineage) — spec: nullable enum. */
/** Provenance (ADR-0026): 'hub' = imported from a model hub; defaults to 'upload'. */
/** Hub identity for source='hub': `{repoId}@{revision}`; null/absent otherwise. */
```
