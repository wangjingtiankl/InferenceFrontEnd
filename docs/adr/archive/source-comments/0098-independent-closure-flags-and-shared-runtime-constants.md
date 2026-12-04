---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0098-independent-closure-flags-and-shared-runtime-constants.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: fdf52905d6ced4a8dd7cf1d3ced4071b1f73b9b7eee4af949e8e0ddfab20100b
---

# Frontend ADR-0098: Independent closure flags and shared runtime constants

## Context

Build-time UI closure flags, polling cadence, and upload limits are shared across many surfaces.

## Decision

Keep authentication closure and registration closure independent, treat the backend as the enforcement authority, centralize the active-org key re-export, and pin build-time flag evaluation with dynamic imports in tests.

## Consequences

Registration can close without locking out existing users, UI flags never masquerade as API security, and upload/polling behavior has one owner.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/constants-closed-flags.test.ts:1`, `src/lib/constants-closed-flags.test.ts:3`, `src/lib/constants-closed-flags.test.ts:4`, `src/lib/constants-closed-flags.test.ts:5`, `src/lib/constants-closed-flags.test.ts:6`, `src/lib/constants-closed-flags.test.ts:8`, `src/lib/constants-closed-flags.test.ts:9`

```text
// 构建期关闭开关的烘焙 —— VITE_AUTH_CLOSED 与 VITE_REGISTRATION_CLOSED 各管各的。
// 事故形态（2026-10-25）：线上后端只关了注册（AUTH_REGISTRATION_OPEN=false），控制台
// 侧若把两枚开关接成同一枚，就会出现两种坏法 —— 都关（登录也被关掉，老客户登不进去）
// 或都不关（注册表单照旧挂在墙上）。所以这里钉住的是**接线**，不是文案：环境变量的值
// 到常量的那一步，两个开关各自独立。
// 动态 import 是故意的：常量的值在模块求值时就被烘焙，静态 import 会把未设开关的
// 那一刻定死 —— 想测「设了开关之后」只能重新求值一次模块（边界用例）。
```

### `src/lib/constants.ts:3`, `src/lib/constants.ts:4`, `src/lib/constants.ts:9`, `src/lib/constants.ts:12`, `src/lib/constants.ts:13`, `src/lib/constants.ts:16`, `src/lib/constants.ts:17`, `src/lib/constants.ts:18`, `src/lib/constants.ts:23`, `src/lib/constants.ts:24`, `src/lib/constants.ts:25`, `src/lib/constants.ts:26`, `src/lib/constants.ts:27`, `src/lib/constants.ts:32`, `src/lib/constants.ts:33`

```text
// The registry (src/lib/storageKeys.ts) owns the literal; this re-export keeps
// existing import sites on constants.ts unchanged.
// Eval run poll — frontend-contract.md §6.3 says 2-5s; report is null until completed.
// Contracts page — order/balance transitions are operator-driven (/admin
// routes, human cadence); queries poll only while an order is non-terminal.
// 注册/登录临时关闭开关 — 构建时烘焙（改 .env 后需重新构建）。true 时落地页
// 隐藏注册/登录入口，/login 与 /register 只渲染维护提示（AuthClosedNotice）。
// 注意：这只关 UI，不封 API —— 需要真正拦截请求时在 nginx/backend 侧配合。
// 注册单独关闭开关 — 构建时烘焙（改 .env 后需重新构建）。与 AUTH_CLOSED 的分工：
// 那一个连登录一起关（整站维护）；这一个只关注册 —— 落地页隐藏注册入口、
// /register 只渲染「注册暂未开放」提示，/login 照常可用（登录仍开放）。
// prod 的权威侧是后端的 AUTH_REGISTRATION_OPEN：它关掉 /auth/phone/register
// （403 auth.REGISTRATION_CLOSED），控制台只负责把这件事说出来。
// Upload pipeline (src/lib/upload.ts): hard gate, single-PUT → multipart cutover,
// proposed part size (server res.partSize wins), part PUT fan-out.
```
