---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0207-authentication-closure-replaces-auth-forms-without-opening-registration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 57b9cecbf7cd29548d34b7b5fad8b6a9396de2b2dc3669479458fee67db59037
---

# Frontend ADR-0207: Authentication closure replaces auth forms without opening registration

## Context

Login and registration can be closed independently while sharing the split auth shell.

## Decision

A closed surface renders only a maintenance card and home link; registration-only closure also offers login. Stack the logo and title in the narrow card.

## Consequences

No closed screen can submit to /auth/*, and the longer localized title remains readable.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/AuthClosedNotice.tsx:9`, `src/components/AuthClosedNotice.tsx:26`

```text
/**
 * 注册/登录临时关闭的维护提示 — VITE_AUTH_CLOSED=true（src/lib/constants.ts
 * AUTH_CLOSED）时由 Login/Register 整体替换表单。复用同一分屏外壳，卡片只留
 * 标题 + 说明 + 返回首页，不渲染任何会触达 /auth/* 的表单。
 *
 * scope="registration" 是另一半：只关注册关闭（登录仍开放，src/lib/constants.ts
 * REGISTRATION_CLOSED）—— 标题与说明另有一套文案，并且多给一个去登录的出口，
 * 因为此时「登录」是仍然可用的路。
 */
/* logo 与标题上下堆叠 —— 九字标题在 max-w-sm 卡内与 logo 并排会被挤到把「登录」拆行 */
```
