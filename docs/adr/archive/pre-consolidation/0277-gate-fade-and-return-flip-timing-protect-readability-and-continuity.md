---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0277-gate-fade-and-return-flip-timing-protect-readability-and-continuity.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a46bdebf579992612000d036c4ba5f4e995c9bf315da79f5e16ee67b47ecc584
---

# Frontend ADR-0277: Gate, fade, and return-flip timing protect readability and continuity

## Context

The gate used to leave a long empty run, the old row should remain during training attention, and the sign must reset before reentry.

## Decision

Move the gate to 0.32 of reflow, fade the old row during evaluation, and flip the sign back after landing but before package reentry.

## Consequences

Pacing stays dense, the prior result is not hidden early, and the loop does not hard-cut.

See [archived source comments](archive/source-comments/0277-gate-fade-and-return-flip-timing-protect-readability-and-continuity.md).
