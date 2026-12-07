---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0007-registration-closure-is-backend-authoritative.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ba1ac67fc6968b2c2b5d1715d96ffd4768d12ff659f3123a18e6cea26859bf5e
---

# Frontend ADR-0007: Registration closure is backend-authoritative

## Context

The console can describe a registration closure but cannot enforce it.

## Decision

VITE_REGISTRATION_CLOSED hides registration UI while AUTH_REGISTRATION_OPEN=false remains the backend authority returning 403 auth.REGISTRATION_CLOSED.

## Consequences

A stale client flag cannot reopen the backend; changing the UI flag requires a new build.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `.env.example:20`, `.env.example:21`, `.env.example:22`, `.env.example:23`

```text
# 只关闭注册（登录仍开放）— VITE_REGISTRATION_CLOSED=true 时落地页隐藏注册入口、
# /register 只渲染「注册暂未开放」提示，/login 照常可用。权威侧是后端的
# AUTH_REGISTRATION_OPEN（false → 403 auth.REGISTRATION_CLOSED）；控制台只负责
# 把这件事说出来。开关在构建时烘焙，改动后需重新构建。见 docs/deploy.md §5。
```
