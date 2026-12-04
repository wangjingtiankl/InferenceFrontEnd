---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0358-expert-and-guided-modes-share-one-reserved-step-model.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ea4032d26f4374ed8a97ac899774a9b596e0571ad035e763e0a2ec90545c271d
---

# Frontend ADR-0358: Expert and guided modes share one reserved step model

## Context

The wizard supports a guided accordion and an expert view with different interaction density.

## Decision

Render the same StepShell content in both modes; expert mode expands it and removes accordion gating.

## Consequences

The two modes cannot drift into different step content or validation models.

See [archived source comments](archive/source-comments/0358-expert-and-guided-modes-share-one-reserved-step-model.md).
