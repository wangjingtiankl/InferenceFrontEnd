---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0327-training-resume-budget-and-recoverability-belong-to-the-wire.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4be9396aa9ce7976e84202cbf17ee01dc89e5e17f44c437df915663ce149ebf6
---

# Frontend ADR-0327: Training resume budget and recoverability belong to the wire

## Context

Training detail displays a tenant job projection and invokes shared resume and cancel actions. Older UI code invented resume fields, a cap of three, and recoverability from error text.

## Decision

The required job.resume pair is the exact count and limit admitted by the backend and the only client-side button gate. Recoverability and resource verdicts come from backend error codes, never job.error text, and the tenant view contains job facts and the frozen spec allow-list rather than machine fields or runner bookkeeping. Count translation options use current and max so unrelated count-key analysis does not misclassify them.

## Consequences

The console must assert no cap of its own, must render quota, non-recoverable, limit, and missing-checkpoint refusals through the taxonomy, must not expose hidden training machine data, and must preserve the wire-derived resumedFrom identity without leaking stored source-job fields.

See [archived source comments](archive/source-comments/0327-training-resume-budget-and-recoverability-belong-to-the-wire.md).
