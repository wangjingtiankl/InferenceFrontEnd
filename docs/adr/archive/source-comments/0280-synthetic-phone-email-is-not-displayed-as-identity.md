---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0280-synthetic-phone-email-is-not-displayed-as-identity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3f231a28163328a17e9eef897881367ebb07668d8cbf64dc3db1abcb069e2470
---

# Frontend ADR-0280: Synthetic phone email is not displayed as identity

## Context

Phone registration uses a synthetic @phone.local address shared by mock and backend auth.

## Decision

Prefer the user name, otherwise strip the synthetic domain and show the phone number.

## Consequences

The header never exposes an implementation-only email address as identity.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/components/layout/TopBar.tsx:77`, `src/components/layout/TopBar.tsx:78`

```text
// 手机注册用户的 email 是合成的 `${phone}@phone.local`(mock 与 module-auth 同一约定)—
// 不当身份展示;优先显示姓名,否则把合成域名剥掉还原手机号。
```
