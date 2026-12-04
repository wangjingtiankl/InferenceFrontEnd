---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0071-dark-elevation-uses-borders-and-glow.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e9cc51811fbcd04bc5bebe92d1825dafa9afcb496533b502e1b9c7421f1cfd8b
---

# Frontend ADR-0071: Dark elevation uses borders and glow

## Context

Shadows are ineffective on dark backgrounds.

## Decision

Replace dark paper shadows with borders, luminance and subtle outer glow; keep duplicate overrides semantically aligned.

## Consequences

Dark hierarchy must not rely on invisible shadows.

See [archived source comments](archive/source-comments/0071-dark-elevation-uses-borders-and-glow.md).
