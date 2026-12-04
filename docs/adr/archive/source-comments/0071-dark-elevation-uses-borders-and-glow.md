---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0071-dark-elevation-uses-borders-and-glow.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 778b2d45621efc37fdc96372e41ac21ce0a0b13d0f0611468d056546e25c3d19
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
