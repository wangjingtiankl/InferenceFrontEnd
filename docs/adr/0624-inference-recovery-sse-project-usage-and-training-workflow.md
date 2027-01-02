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

This domain record consolidates ADR-0445 through ADR-0450. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0445 — Inference request policy owns cold-start and one-retry semantics.** Keep 503 cold-start hold, exactly one abortable retry, and 429 countdown arming in requestWithPolicy. Surface a second 503 without another retry, and use one errKind for display.
- **ADR-0446 — Mock inference 401 recovery replaces stale demo keys only.** In the mock environment, replace a stale stored key with the demo key and continue; keep this compatibility path out of production authentication semantics.
- **ADR-0447 — Inference SSE preserves named frames and skips non-delta JSON.** Retain the event: line for named SSE frames, leave anonymous frames bare, and skip valid JSON frames that contain no delta rather than appending their raw contents to the answer.
- **ADR-0448 — Project usage reconciles allocation and actual consumption.** Reconcile reported allocation with actual consumption rather than treating an allocation ceiling as spent usage.
- **ADR-0449 — Training error hints use the shared backend taxonomy.** Derive hints from the shared raw training error codes rather than parsing translated messages.
- **ADR-0450 — Training wizard blocks advancement until required choices are valid.** Require a valid selection before advancing a step and keep step validation independent from submit-time mutation errors.

## Consequences

- **ADR-0445:** Retry behavior is bounded and consistent, cancellation works, and UI code does not duplicate transport policy.
- **ADR-0446:** Local demos recover after key rotation without weakening real 401 handling.
- **ADR-0447:** Named event routing survives parsing and heartbeat/metadata frames do not corrupt generated text.
- **ADR-0448:** Project summaries distinguish reserved capacity from consumed capacity.
- **ADR-0449:** Guidance remains correct across locales and server wording changes.
- **ADR-0450:** Users cannot skip required inputs and fixing a step does not clear unrelated server errors.

