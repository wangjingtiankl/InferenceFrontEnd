---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0127-protected-route-return-destination.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e22d1eb53ae1572db8b477a5bd482c4da9ec7b19cff40c8b7e2765a66bf23661
---

# Frontend ADR-0127: Protected-route return destination

## Context

The Protected gate redirects unauthenticated users to login.

## Decision

Preserve the original path plus query through router state and the return query parameter.

## Consequences

Session expiry does not discard the user destination or dump an authenticated deep link onto the marketing home.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/App.tsx:74`

```text
/**
 * 未认证访问统一回 /login 并携带原路径（state.from + ?return= 双通道），
 * 登录成功后由 Login 读取并跳回，避免会话失效把用户丢回营销首页丢失上下文。
 */
```
