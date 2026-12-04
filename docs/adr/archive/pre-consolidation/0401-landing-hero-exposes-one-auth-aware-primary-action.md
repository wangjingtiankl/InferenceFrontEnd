---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0401-landing-hero-exposes-one-auth-aware-primary-action.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b6f8417de9f478d62c88c8afc0148a38526804a62dc906c91246bfeeefc4b3f2
---

# Frontend ADR-0401: Landing hero exposes one auth-aware primary action

## Context

hero.tsx is the first landing section and owns its primary CTA.

## Decision

Render one primary action whose label and destination come from the shared auth-aware CTA contract; do not add a competing conversion button.

## Consequences

The first screen has a clear action and signed-in versus signed-out routing stays consistent with navigation.

See [archived source comments](archive/source-comments/0401-landing-hero-exposes-one-auth-aware-primary-action.md).
