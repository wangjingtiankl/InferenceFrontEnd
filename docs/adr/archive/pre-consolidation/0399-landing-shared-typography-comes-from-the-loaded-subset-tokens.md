---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0399-landing-shared-typography-comes-from-the-loaded-subset-tokens.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 2828af93ae6f1a80d788c11b7f3129b1c6a82a54109c6a49bca32dc6d5122a29
---

# Frontend ADR-0399: Landing shared typography comes from the loaded subset tokens

## Context

content.ts defines display typography used across landing components.

## Decision

Reuse the shared font-weight and tracking tokens supported by the landing font subset instead of introducing arbitrary weights.

## Consequences

Headings remain visually consistent and the browser does not synthesize unsupported faces.

See [archived source comments](archive/source-comments/0399-landing-shared-typography-comes-from-the-loaded-subset-tokens.md).
