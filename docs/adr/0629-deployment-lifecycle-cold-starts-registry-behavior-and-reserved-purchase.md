---
status: accepted
date: 2026-12-04
consolidates:
  - "0475"
  - "0476"
  - "0477"
  - "0478"
  - "0479"
  - "0480"
---

# Frontend ADR-0629: Deployment lifecycle, cold starts, registry behavior, and reserved purchase

## Context

This domain record consolidates ADR-0475 through ADR-0480. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0475 — Deployment lifecycle outbox events and demo timing.** Pure tick functions advance dwell-based states. Ready events carry endpoint causes and failures carry error causes; only persisted outbox event kinds reach timelines, never transient states. Warm-pool startup completes inside Retry-After, ready fixtures use recent transition timestamps, idle drain is compressed for repeatable demos, eval dwell exceeds one polling interval, validation fills missing detection, and durable failure facts outlive deleted deployment rows.
- **ADR-0476 — Cold-start estimate branches and warming visibility.** At or above 20 samples, publish a derived P90 and point ETA; below the floor, publish only sample count and observed min/max. Estimates are recomputed at read time, appear only in warming states, and disappear on ready or scaled-to-zero rows until a wake begins.
- **ADR-0477 — Registry deletion deduplication hub import and adapter inheritance.** Soft-deleted models remain addressable by id while lists filter them; delete is idempotent and org-scoped. Invalid state filters fail with 400. Blob signing is write-once. Base weights enter as hub links, adapters use the single fine_tune body, inherit detection and its original timestamp, and require a valid available detected parent. Hub training needs detection but no staged weight copy. Tenant offerings omit provider and price internals; retired metered sizing routes stay absent.
- **ADR-0478 — Reserved quote promise purchase replay and renewal.** Quotes always return 200 with a sellable/refusal discriminant. The opaque tenant-bound single-use handle freezes the arrangement and is the idempotency key. Purchase starts provisioning immediately and replay returns the original deployment without a second debit. Refusal leaves no endpoint, ledger row, spent handle, or balance change. Renewal uses expectedReservedUntil as a CAS base. Query validation precedes org lookup, menus and quotes share feasible rungs, and the console renders platform refusal packets rather than composing them.
- **ADR-0479 — Reserved speech declaration arm.** The speech arm uses RTF and concurrency, has no contexts key, and that absence is its wire discriminant. Measured ASR can be quoted; unmeasured TTS returns an empty menu with a speech-shaped refusal. Mixed or wrong-arm bodies are rejected, and counterfactuals never cross arms.
- **ADR-0480 — Training allow-list projection and resume verdicts.** The server accepts lora or qlora even though the wire enum lists more methods. Job responses are allow-list projections: framework, maxSteps, sourceJobId, resumeCount, oom, and progressStep stay internal. The tenant receives derived resume count/limit/resumedFrom. Resume verdict precedence includes OOM, resume limit, and checkpoint availability; OOM is a runner flag, not inferred from error text. Legacy out-of-scope methods remain renderable.

## Consequences

- **ADR-0475:** The demo remains observable without waiting production durations, while timeline and deletion behavior match the backend contract; mock durations are not backend SLAs. See [archived source comments](archive/source-comments/0475-deployment-lifecycle-outbox-events-and-demo-timing.md).
- **ADR-0476:** The console can render honest measured or sparse estimates without showing a card or a stale seeded ETA. See [archived source comments](archive/source-comments/0476-cold-start-estimate-branches-and-warming-visibility.md).
- **ADR-0477:** Mock behavior matches the backend registry rather than reviving removed routes or inventing a second contract. See [archived source comments](archive/source-comments/0477-registry-deletion-deduplication-hub-import-and-adapter-inheritance.md).
- **ADR-0478:** Preview equals bill, retries cannot double-charge, infeasible declarations are not offered, and legacy rows render no invented promise. See [archived source comments](archive/source-comments/0478-reserved-quote-promise-purchase-replay-and-renewal.md).
- **ADR-0479:** The console can distinguish arms without caller-supplied machine choice and never invents a sale for an unmeasured checkpoint. See [archived source comments](archive/source-comments/0479-reserved-speech-declaration-arm.md).
- **ADR-0480:** The console cannot depend on hidden runner fields or misclassify recoverability from message text. See [archived source comments](archive/source-comments/0480-training-allow-list-projection-and-resume-verdicts.md).

## Sources

- [ADR-0475 — Deployment lifecycle outbox events and demo timing](archive/pre-consolidation/0475-deployment-lifecycle-outbox-events-and-demo-timing.md)
- [ADR-0476 — Cold-start estimate branches and warming visibility](archive/pre-consolidation/0476-cold-start-estimate-branches-and-warming-visibility.md)
- [ADR-0477 — Registry deletion deduplication hub import and adapter inheritance](archive/pre-consolidation/0477-registry-deletion-deduplication-hub-import-and-adapter-inheritance.md)
- [ADR-0478 — Reserved quote promise purchase replay and renewal](archive/pre-consolidation/0478-reserved-quote-promise-purchase-replay-and-renewal.md)
- [ADR-0479 — Reserved speech declaration arm](archive/pre-consolidation/0479-reserved-speech-declaration-arm.md)
- [ADR-0480 — Training allow-list projection and resume verdicts](archive/pre-consolidation/0480-training-allow-list-projection-and-resume-verdicts.md)
