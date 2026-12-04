---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0144-refresh-is-silent-for-an-existing-session.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d512fd83d34c1b356d09f97a0b1f97a3ea51b687c9159a58441ca85bb6b73acd
---

# Frontend ADR-0144: Refresh is silent for an existing session

## Context

Auth refresh regression tests and useAuth.refresh.

## Decision

Do not set loading when a user is already loaded because AuthGate refreshes on every route change.

## Consequences

Navigation does not unmount the Layout subtree or replace the console with a full-screen spinner.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/stores/auth.test.ts:1`, `src/stores/auth.test.ts:2`, `src/stores/auth.test.ts:3`, `src/stores/auth.test.ts:26`

```text
// Regression: refresh() must not flip `loading` when a user is already loaded.
// AuthGate re-runs refresh() on every route change; setting loading makes
// Protected show a full-screen spinner and unmount the whole Layout subtree.
// Synchronous portion must not set loading — that is what unmounted Layout per navigation.
```

### `src/stores/auth.ts:30`, `src/stores/auth.ts:31`

```text
// 已有 user 时静默再验证：AuthGate 每次路由切换都调 refresh，
// 置 loading 会让 Protected 全屏 spinner 并卸载整棵 Layout 子树。
```
