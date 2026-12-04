---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0318-authentication-closure-and-attribution-preserve-backend-authority.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 17cc4c59556c3a941834bb8ea26b2ed17ac426174546731df36ff882d11f6cbf
---

# Frontend ADR-0318: Authentication closure and attribution preserve backend authority

## Context

The console exposes build-time auth and registration closure flags that describe backend decisions. Login and registration also carry return context and acquisition attribution into session establishment.

## Decision

VITE_AUTH_CLOSED replaces both forms with maintenance copy, while VITE_REGISTRATION_CLOSED closes only registration, keeps login usable, withdraws sign-up exits, and offers a login route from the closure notice. Protected-route login returns to state.from, and direct registration still records unknown or ref attribution once unless registration is closed.

## Consequences

The build flag must never be treated as the backend authorization mechanism, closing registration must not close login, anonymous users must not receive dead sign-up actions, and attribution must not record a conversion that cannot occur.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/Login.tsx:18`, `src/pages/Login.tsx:24`, `src/pages/Login.tsx:44`, `src/pages/Login.tsx:45`

```text
// 未认证被 Protected 送来时带 state.from — 登录后跳回原上下文
// 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）— 只渲染维护提示，不挂表单。
// 注册关闭时不给「创建账户」这个出口 —— 点了只会撞上一堵墙。
// 一行说明为什么没有这扇门，登录照常。
```

### `src/pages/Register.tsx:18`, `src/pages/Register.tsx:19`, `src/pages/Register.tsx:20`, `src/pages/Register.tsx:32`, `src/pages/Register.tsx:35`

```text
// 直接进 /register（没走落地页 CTA）也要完成归因：没有已记录的入口就按 wire
// 默认值 unknown 记一条；邀请链接直达 /register?ref= 的码也在此收下，新组织
// 落成后由 ReferralBind 绑定一次（ADR-0042）。注册关闭时不记 —— 没有转化可言。
// 注册/登录临时关闭（VITE_AUTH_CLOSED，构建时烘焙）— 只渲染维护提示，不挂表单。
// 只关注册关闭（VITE_REGISTRATION_CLOSED）— 登录仍然可用，所以提示里给一条去登录的路。
```

### `src/pages/registration-closed.test.tsx:6`, `src/pages/registration-closed.test.tsx:118`

```text
// 权威侧是后端那枚开关；控制台这边只有一个构建期开关，两件事别搞混。
// 「还没有账户？创建账户」这个出口在注册关闭时是死路，撤掉并说明原因。
```
