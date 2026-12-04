---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0062-verification-runs-again-at-release-time.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fd80725ace2f1b9f094b7697d622afce89326362b322af49c120a5d42e098982
---

# Frontend ADR-0062: Verification runs again at release time

## Context

The normal gate belongs to pre-push, which release operators may bypass or may have run long ago.

## Decision

Run verification again immediately before building a release.

## Consequences

Releases cannot rely only on earlier checks; failures stop before artifacts are produced.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/release-console.mjs:137`

```text
// 2. 闸门。verify 不在闸门里（它是 pre-push 的），所以发布前必须自己再跑一次。
```
