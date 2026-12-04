---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0419-signed-out-signup-attribution-is-recorded-once.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 96c0616671ae5c3708f0e61b2fc3afb764fb2acbf38024a2f5e6a1538b8027cf
---

# Frontend ADR-0419: Signed-out signup attribution is recorded once

## Context

shared.tsx sends registration through the acquisition-aware signup CTA.

## Decision

Record acquisition attribution for signed-out registration, but do not retrigger referral binding for an authenticated user.

## Consequences

Referral state remains stable and navigation does not overwrite an existing user attribution.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/landing/shared.tsx:18`, `src/pages/landing/shared.tsx:19`, `src/pages/landing/shared.tsx:20`

```text
// 注册 CTA 归因：点注册时记下入口渠道与来源，供新组织落成后的 referral
// 绑定随事实上报（ADR-0042 —— 不再发无条件赠金）。已登录时这些 CTA 跳
// 控制台，不记 —— 不替既有组织重复触发绑定。
```
