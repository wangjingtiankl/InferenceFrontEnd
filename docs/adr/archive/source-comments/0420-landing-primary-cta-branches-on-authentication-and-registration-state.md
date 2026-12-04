---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0420-landing-primary-cta-branches-on-authentication-and-registration-state.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7bbd4d518c0c1e5a44af56eef3ca186a428144d26087d22dc3d58c04404dcc25
---

# Frontend ADR-0420: Landing primary CTA branches on authentication and registration state

## Context

usePrimaryCta centralizes the label, destination, click handler, and closed state used by landing sections.

## Decision

Signed-in users are sent to create a deployment; signed-out users are sent to registration. Disable the signed-out action when authentication or registration is closed while retaining the correct label.

## Consequences

All landing CTAs route consistently and do not offer an unavailable signup flow.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/shared.tsx:29`, `src/pages/landing/shared.tsx:44`, `src/pages/landing/shared.tsx:57`, `src/pages/landing/shared.tsx:58`

```text
/**
 * 主 CTA 的分叉 —— 首屏、块 04 价格卡与块 05 自助支三处共用的同一根线。
 *
 * 已登录读者点 `/register` 看到的是注册表单（`Register.tsx` 无「已登录则弹回」
 * 分支，`AuthGate` 也不拦已登录访客进公开路径）—— 那是一条死路，不是体验差异。
 * 所以「注册 / 去部署」不是两个 CTA，是同一个 CTA 的两种状态：动词与目的地
 * 同串改，读者点之前能预测点完去哪（docs/landing-rewrite-brief.md §5 通则一）。
 *
 * `closed` 只在注册临时关闭且读者未登录时为真，调用方据此把链接换成维护提示
 * （`AUTH_CLOSED` / `REGISTRATION_CLOSED`，构建时烘焙）。
 */
/** 已登录落深链 `/deployments?new=1`（ROUTE_MANIFEST 的列表路由 + 已注册深链参数）。 */
// 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）时替换注册向 CTA 的占位 —
// 非交互 span，不带 hover/focus 类，视觉同款降透明。恢复开关后原 Link 原样回来。
```
