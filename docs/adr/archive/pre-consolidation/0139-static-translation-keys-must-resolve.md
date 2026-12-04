---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0139-static-translation-keys-must-resolve.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1931f4d09518170f39e0f314b202f0de4d79c21c19a8d7a6cecbb97e2eb8e2e0
---

# Frontend ADR-0139: Static translation keys must resolve

## Context

src/i18n/key-exists.test.ts supplements zh/en parity with runtime-style key resolution.

## Decision

Resolve exact paths, plural bases, array indices, and the pricing namespace; deliberately exclude dynamic concatenations and option-bearing calls from the static-key regex.

## Consequences

A typo present in both locale books is caught even though parity alone would report equal key sets.

See [archived source comments](archive/source-comments/0139-static-translation-keys-must-resolve.md).
