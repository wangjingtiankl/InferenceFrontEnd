---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0212-closed-loop-payloads-tell-a-single-moving-not-copying-story.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ae4c11cff9d7644e358cdba97eefbe665411601bb68bd6122b088675951d9a6f
---

# Frontend ADR-0212: Closed-loop payloads tell a single moving-not-copying story

## Context

The package changes payload by phase and the three deployment numbers later return to training.

## Decision

Show only one payload at a time. Treat the three numbers as moving back to training, so the deployment group leaves together.

## Consequences

The visual narrative remains legible and preserves the intended data-reuse semantics.

See [archived source comments](archive/source-comments/0212-closed-loop-payloads-tell-a-single-moving-not-copying-story.md).
