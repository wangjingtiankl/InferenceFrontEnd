---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0006-closed-auth-ui-flag-is-build-time-state.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8580d1980ad04a570e27bdcdfe35e84f229f3503ac1adf620fb0289ac16bda43
---

# Frontend ADR-0006: Closed-auth UI flag is build-time state

## Context

VITE_AUTH_CLOSED controls public login and registration entry points during a closure.

## Decision

Bake the flag into the client, hide the relevant entries, render maintenance notices, and leave existing sessions alone.

## Consequences

The flag does not secure the API; changes require a rebuild and backend authorization remains authoritative.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.env.example:15`, `.env.example:16`, `.env.example:17`

```text
# 临时关闭注册/登录 — VITE_AUTH_CLOSED=true 时落地页隐藏注册/登录入口，
# /login 与 /register 只渲染维护提示（已登录用户的既有会话不受影响）。
# 只关 UI 不封 API；开关在构建时烘焙，改动后需重新构建。见 docs/deploy.md §5。
```
