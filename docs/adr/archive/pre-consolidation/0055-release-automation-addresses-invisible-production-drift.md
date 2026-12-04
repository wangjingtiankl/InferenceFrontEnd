---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0055-release-automation-addresses-invisible-production-drift.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6e8d53de6067d01168cf05b8822f34d4ee23744b8afcbe1c60b1b2323c7f1ecd
---

# Frontend ADR-0055: Release automation addresses invisible production drift

## Context

Production once ran a 16-day-old console with retired claims and no reliable build identity; manual cutover bypassed repeatable verification.

## Decision

Provide one explicit, attributable release command instead of an undocumented manual sequence.

## Consequences

Future releases have a repeatable path tied to a verified build rather than an unknown latest image.

See [archived source comments](archive/source-comments/0055-release-automation-addresses-invisible-production-drift.md).
