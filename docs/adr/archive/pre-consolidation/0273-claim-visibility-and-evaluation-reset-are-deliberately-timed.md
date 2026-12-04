---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0273-claim-visibility-and-evaluation-reset-are-deliberately-timed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 57a84ae9e2e4ed9d7a2074df4a3c39bb0aefb393838a88f7f439b69172179ce2
---

# Frontend ADR-0273: Claim visibility and evaluation reset are deliberately timed

## Context

The viewer must see claimed training cells, and old scores must disappear before the next evaluation.

## Decision

Keep the tick strip visible until claims land, and reset evaluation progress at training start so old scores collapse before new ones appear.

## Consequences

The mechanism is understandable and scores do not jump between cycles.

See [archived source comments](archive/source-comments/0273-claim-visibility-and-evaluation-reset-are-deliberately-timed.md).
