---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0130-public-admin-and-not-found-route-boundaries.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2f2217127db049ae13b45e39d22064054a1bb3f1e8975565dee2a53ccb9be303
---

# Frontend ADR-0130: Public, admin, and not-found route boundaries

## Context

English public routes, the operator announcement route, and the console catch-all in src/App.tsx.

## Decision

Reuse public components under /en/* with the English HTML entry; keep admin routes out of the navigation manifest and rely on the backend guard; render unknown console routes inside the authenticated layout.

## Consequences

English document heads stay correct, operator navigation stays hidden without weakening authorization, and authenticated 404s retain console context.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/App.tsx:187`, `src/App.tsx:214`, `src/App.tsx:217`

```text
/* 英文公开页 — 与 zh 公开页同组件，语言由 LocaleGate 按 URL 强制；
              文档头（og/hreflang）来自第二 HTML 入口 en/index.html */
/* 运营面不进 ROUTE_MANIFEST（不出现在侧栏/移动导航）——URL 直达，
                非 operator 会话由后端 admin-guard 的 403 在页内显式呈现。 */
/* 404 留在控制台里（带侧栏/面包屑上下文），未认证则由 Protected 引去 /login。
                不再全局踢回 `/` — 那会把已登录用户丢到营销首页丢光上下文。 */
```
