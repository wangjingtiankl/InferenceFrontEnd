---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0129-anonymous-protected-route-page-views.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c183b67d8dc9c81722e55553cdfd92f8d66f01db9a72f013448815a72e9c1639
---

# Frontend ADR-0129: Anonymous protected-route page views

## Context

PageViewBeacon is mounted inside Protected and reports route changes.

## Decision

Emit only anonymous page_view events for protected routes; exclude public pages and omit org, user, and query identity.

## Consequences

Public traffic remains on the anonymous funnel path and page-view reporting cannot become a user or tenant tracking surface.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/App.tsx:117`

```text
/**
 * 控制台路由的页面浏览信标 —— 每次路由切换发一条 `page_view`（gh #248）。
 * 客户端导航不产生任何 HTTP 请求，没有它后端只知道控制台报了多少错，
 * 不知道展示了多少页。
 *
 * 挂在 <Protected> 里：公开页（/、/login、/register、/privacy、/terms、/docs、
 * /calculator 及其 /en/* 变体）在 Protected 之外，天然不产生 page_view ——
 * 公开面那一侧走的是 reportFunnelStep 那套匿名漏斗。
 *
 * 只发事件、不渲染任何东西；页面身份（orgId / 用户 id / query）一个都不带 ——
 * 漏斗一直是匿名的，页面浏览同样匿名。事件去重与预算都在 reportPageView 里。
 */
```
