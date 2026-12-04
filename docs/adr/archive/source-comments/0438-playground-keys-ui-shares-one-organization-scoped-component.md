---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0438-playground-keys-ui-shares-one-organization-scoped-component.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 30f0cfbfa120aa1cd54349ecea1cf4f7a5a3164ba736bcb87c3af6cb503bc669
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
