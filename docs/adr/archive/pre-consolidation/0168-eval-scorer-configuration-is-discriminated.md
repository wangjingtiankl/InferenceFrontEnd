---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0168-eval-scorer-configuration-is-discriminated.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e5518998d9ee0bf3bc42677750f3771c1d7a5b977d4371166d786ed8e4dbad39
---

# Frontend ADR-0168: Eval scorer configuration is discriminated

## Context

EvalScorerConfig refines the generated flat all-optional scorer shape.

## Decision

Narrow string versus judge scorers, attach normalization knobs to string scorers, and attach judgeVersionId plus rubric to judge scorers.

## Consequences

EvalDetail can safely branch on scorer type and send the correct judge inputs.

See [archived source comments](archive/source-comments/0168-eval-scorer-configuration-is-discriminated.md).
