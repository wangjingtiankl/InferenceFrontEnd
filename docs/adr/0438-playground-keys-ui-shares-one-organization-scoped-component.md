---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0438: Playground keys UI shares one organization-scoped component

## Context

KeysTab renders gateway-key management inside the Playground.

## Decision

Reuse the shared key-management component so organization selection and key mutations have one owner.

## Consequences

Playground and API-key pages cannot drift in masking, revocation, or tenant scoping.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/KeysTab.tsx:11`

```text
/* 密钥管理 = /api-keys 同一份组件（创建/列表/吊销），不再是原始 JSON dump */
```
