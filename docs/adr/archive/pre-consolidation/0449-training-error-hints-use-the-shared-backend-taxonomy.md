---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0449-training-error-hints-use-the-shared-backend-taxonomy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8fca6d58719bc2dc2162ec9b7d9101ddee2ad86cfc6427706f452f74300c497a
---

# Frontend ADR-0449: Training error hints use the shared backend taxonomy

## Context

JobErrorHint maps training failures to user guidance.

## Decision

Derive hints from the shared raw training error codes rather than parsing translated messages.

## Consequences

Guidance remains correct across locales and server wording changes.

See [archived source comments](archive/source-comments/0449-training-error-hints-use-the-shared-backend-taxonomy.md).
