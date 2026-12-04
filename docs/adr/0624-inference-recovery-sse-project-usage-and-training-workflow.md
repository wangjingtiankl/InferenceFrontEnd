---
status: accepted
date: 2026-12-04
consolidates:
  - "0445"
  - "0446"
  - "0447"
  - "0448"
  - "0449"
  - "0450"
---

# Frontend ADR-0624: Inference recovery, SSE, project usage, and training workflow

## Context

This domain record consolidates ADR-0445 through ADR-0450. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0445 — Inference request policy owns cold-start and one-retry semantics.** Keep 503 cold-start hold, exactly one abortable retry, and 429 countdown arming in requestWithPolicy. Surface a second 503 without another retry, and use one errKind for display.
- **ADR-0446 — Mock inference 401 recovery replaces stale demo keys only.** In the mock environment, replace a stale stored key with the demo key and continue; keep this compatibility path out of production authentication semantics.
- **ADR-0447 — Inference SSE preserves named frames and skips non-delta JSON.** Retain the event: line for named SSE frames, leave anonymous frames bare, and skip valid JSON frames that contain no delta rather than appending their raw contents to the answer.
- **ADR-0448 — Project usage reconciles allocation and actual consumption.** Reconcile reported allocation with actual consumption rather than treating an allocation ceiling as spent usage.
- **ADR-0449 — Training error hints use the shared backend taxonomy.** Derive hints from the shared raw training error codes rather than parsing translated messages.
- **ADR-0450 — Training wizard blocks advancement until required choices are valid.** Require a valid selection before advancing a step and keep step validation independent from submit-time mutation errors.

## Consequences

- **ADR-0445:** Retry behavior is bounded and consistent, cancellation works, and UI code does not duplicate transport policy. See [archived source comments](archive/source-comments/0445-inference-request-policy-owns-cold-start-and-one-retry-semantics.md).
- **ADR-0446:** Local demos recover after key rotation without weakening real 401 handling. See [archived source comments](archive/source-comments/0446-mock-inference-401-recovery-replaces-stale-demo-keys-only.md).
- **ADR-0447:** Named event routing survives parsing and heartbeat/metadata frames do not corrupt generated text. See [archived source comments](archive/source-comments/0447-inference-sse-preserves-named-frames-and-skips-non-delta-json.md).
- **ADR-0448:** Project summaries distinguish reserved capacity from consumed capacity. See [archived source comments](archive/source-comments/0448-project-usage-reconciles-allocation-and-actual-consumption.md).
- **ADR-0449:** Guidance remains correct across locales and server wording changes. See [archived source comments](archive/source-comments/0449-training-error-hints-use-the-shared-backend-taxonomy.md).
- **ADR-0450:** Users cannot skip required inputs and fixing a step does not clear unrelated server errors. See [archived source comments](archive/source-comments/0450-training-wizard-blocks-advancement-until-required-choices-are-valid.md).

## Sources

- [ADR-0445 — Inference request policy owns cold-start and one-retry semantics](archive/pre-consolidation/0445-inference-request-policy-owns-cold-start-and-one-retry-semantics.md)
- [ADR-0446 — Mock inference 401 recovery replaces stale demo keys only](archive/pre-consolidation/0446-mock-inference-401-recovery-replaces-stale-demo-keys-only.md)
- [ADR-0447 — Inference SSE preserves named frames and skips non-delta JSON](archive/pre-consolidation/0447-inference-sse-preserves-named-frames-and-skips-non-delta-json.md)
- [ADR-0448 — Project usage reconciles allocation and actual consumption](archive/pre-consolidation/0448-project-usage-reconciles-allocation-and-actual-consumption.md)
- [ADR-0449 — Training error hints use the shared backend taxonomy](archive/pre-consolidation/0449-training-error-hints-use-the-shared-backend-taxonomy.md)
- [ADR-0450 — Training wizard blocks advancement until required choices are valid](archive/pre-consolidation/0450-training-wizard-blocks-advancement-until-required-choices-are-valid.md)
