---
status: accepted
date: 2026-12-04
consolidates:
  - "0373"
  - "0374"
  - "0375"
  - "0376"
  - "0377"
  - "0378"
---

# Frontend ADR-0612: Dashboard readiness, deployment failures, OpenAPI docs, and eval creation

## Context

This domain record consolidates ADR-0373 through ADR-0378. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0373 — Workflow readiness depends on all required upstream facts.** Expose readiness only when all required upstream records and assets are available; upstream absence remains a blocked state rather than an inferred success.
- **ADR-0374 — Dashboard count-up effects live inside the card component.** Keep the count-up effect at card scope so each mounted card owns its own lifecycle and cleanup.
- **ADR-0375 — Deployment failure details use durable platform facts.** Show durable backend facts and the documented failure interpretation instead of speculative machine diagnostics.
- **ADR-0376 — OpenAPI rendering is defensive and preserves unknown spec data.** Fall back to the original node for missing targets and unresolved references, and preserve unknown tags as raw spec content rather than dropping them.
- **ADR-0377 — Evaluation creation uses JSONL datasets and the backend sample-limit default.** Accept JSONL datasets only. Omit a blank positive sample limit so the backend default maxExamples of 200 applies instead of sending a guessed value.
- **ADR-0378 — Evaluation deep links only advance wizard state.** Apply a deep-linked step only as a forward transition; never let an older URL value move the form backward and erase entered data.

## Consequences

- **ADR-0373:** Workflow actions cannot claim readiness on partial data and failures remain tied to the missing upstream resource.
- **ADR-0374:** Grid rerenders do not restart unrelated animations, and unmounted cards release their effects.
- **ADR-0375:** The detail view remains useful after incidents and does not expose reserved machine details.
- **ADR-0376:** New or malformed backend schema additions do not crash the docs page and retain information for diagnosis.
- **ADR-0377:** Wire requests match the backend contract, users see the effective default, and malformed non-JSONL sources cannot be submitted.
- **ADR-0378:** Back/forward navigation and stale links cannot silently reset later steps.

