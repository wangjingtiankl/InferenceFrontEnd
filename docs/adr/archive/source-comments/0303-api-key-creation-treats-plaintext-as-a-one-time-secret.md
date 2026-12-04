---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0303-api-key-creation-treats-plaintext-as-a-one-time-secret.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d60b8296ecaf5236c0d2f565525c31540e0a9f78a9ab3ed89715ad21a82e848a
---

# Frontend ADR-0303: API key creation treats plaintext as a one-time secret

## Context

The page is the single key-management implementation and is also embedded in the Playground. Creation can be entered from an empty list or a same-route return deep link, and the create response is the only opportunity to reveal plaintext.

## Decision

A successful create must include the secret; a row without plaintext is a failure, not success. The reveal stays mounted outside the collapsible form, return URLs are parsed against a dummy origin and constrained to safe local targets, and clipboard failures remain silent and rejection-free.

## Consequences

Dismissing the form must never lose the only copy of a key. Invalid or external return targets must not become navigation targets, clipboard support cannot be assumed, and embedded and standalone key management must retain identical behavior.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/ApiKeys.tsx:25`, `src/pages/ApiKeys.tsx:60`, `src/pages/ApiKeys.tsx:61`, `src/pages/ApiKeys.tsx:65`, `src/pages/ApiKeys.tsx:75`, `src/pages/ApiKeys.tsx:87`, `src/pages/ApiKeys.tsx:88`, `src/pages/ApiKeys.tsx:106`, `src/pages/ApiKeys.tsx:141`, `src/pages/ApiKeys.tsx:142`, `src/pages/ApiKeys.tsx:143`, `src/pages/ApiKeys.tsx:204`, `src/pages/ApiKeys.tsx:205`, `src/pages/ApiKeys.tsx:333`

```text
/**
 * 密钥管理（创建 / 列表 / 吊销）。`embedded` 时省略 PageHeader 并压缩纵向间距，
 * 供演练场「密钥」页签内嵌复用 — 密钥管理只有这一份实现。
 */
// 空列表自动展开创建面板，给出明显入口（canonical 列表为主区）
// 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
// ?return= 深链在已挂载页面上变化时也要展开（组件随 searchParams 复用）
// Create response is flat {key, keyId, keyPrefix, …} — plaintext shown once.
// gh #78: a create that answers without the secret is NOT a usable key —
// the row exists but its plaintext is gone, so this must not read as success.
// Validate via URL parsing against dummy origin to reject protocol/host tricks; allow : for query values like ?filter=state:running
// Single clipboard entry point (unwrap.copyText) — a copy the platform could
// not perform (missing navigator.clipboard, rejected write) stays silent-safe:
// no copied badge, no success toast, and never an unhandled rejection.
// One-time plaintext reveal — deliberate flow, kept visible outside the
// collapsible create panel so dismissing the form never hides the secret.
/* one-time secret reveal — stays visible after the form collapses */
```
