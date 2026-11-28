---
status: accepted
date: 2026-11-28
---

# Frontend ADR-0071: Dark elevation uses borders and glow

## Context

Shadows are ineffective on dark backgrounds.

## Decision

Replace dark paper shadows with borders, luminance and subtle outer glow; keep duplicate overrides semantically aligned.

## Consequences

Dark hierarchy must not rely on invisible shadows.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/index.css:162`, `src/index.css:330`

```text
/* 暗色下阴影不可见，改用边框与微弱外发光区分层级 */
/* 暗色下纸张阴影已改为描边，避免在深色基底上不可见 */
```
