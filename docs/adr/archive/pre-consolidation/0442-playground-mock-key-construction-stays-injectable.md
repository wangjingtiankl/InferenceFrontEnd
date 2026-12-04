---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0442-playground-mock-key-construction-stays-injectable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 76e9656c635a611b5b197b8d2923ab9173ad2a81e172aaefd154d600b0aef5b5
---

# Frontend ADR-0442: Playground mock key construction stays injectable

## Context

shared.ts exposes a mock API-key helper used by the local demo environment.

## Decision

Keep mock key construction in a named injectable helper rather than scattering demo credentials through request code.

## Consequences

Tests and the mock environment can supply deterministic credentials without production paths depending on demo values.

See [archived source comments](archive/source-comments/0442-playground-mock-key-construction-stays-injectable.md).
