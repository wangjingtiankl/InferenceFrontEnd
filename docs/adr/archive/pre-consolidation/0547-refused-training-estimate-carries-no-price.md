---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0547-refused-training-estimate-carries-no-price.md
source-status: accepted
source-date: 2026-11-30
source-body-sha256: 7fbc10b829d0cb4db444a3e75450c6582ddcec0a40eac6684a6f576ed7d9dc63
---

# Frontend ADR-0547: A refused training estimate carries no price

## Context

`/billing` → 预估 built its result caption from live form state while the amount was the last successful response, and a rejected request left the previous result mounted. A customer who priced 13B and then typed 70 saw 「预估 ¥150.19 · 70B」 next to the refusal banner — a quote for a job the platform refuses (gh #102). The same submission answered `Invalid request arguments` with nothing else, because the console printed `message` and discarded the wire's `details[]`, so none of the four inputs was named (gh #101).

The API was right in both cases: `POST /billing/training/estimate` answers `400 training-lifecycle.BASE_MODEL_OUT_OF_SCOPE` for a declared base over the bound and `400 core.INVALID_ARGUMENT` with a zod issue array for an out-of-range number, and neither carries a price.

## Decision

`src/pages/billing/useCostEstimate.ts` owns the preview as a snapshot, `EstimateResult = { estimate, config }`. The four declared numbers are captured before the request and the card — caption, confidence line and raw JSON — renders only from that snapshot, so an edit cannot relabel a completed price. Any rejection clears the result, leaving the banner and its retry as the only thing on screen.

The banner composes two owners: `explainError` with the training scope for the platform's verdict, and `explainFieldIssues` (`src/lib/error-taxonomy.ts`) for the field detail. `explainFieldIssues` maps only the wire's own issue shape — `too_small` / `too_big` with `minimum` / `maximum` / `inclusive` onto `common.validation.*` — and falls back to the backend's verbatim issue text for anything else, so an unmapped code still reaches the screen unchanged.

The console states no bound of its own. The 16B scope and the positive-row bound are the platform's numbers, and no client-side pre-validation is added to "improve" the exchange; `mock/handlers/mlops/billing.ts` mirrors both refusal shapes instead, because a branch the mock cannot answer is a branch no test can pin.

## Consequences

- A refused configuration cannot be read as a quote on the money page.
- The priced configuration stays truthful across edits, including a mid-flight language switch.
- Field-level validation copy now has one owner shared with the rest of the error taxonomy; new zod issue codes need an entry there, not a call-site ternary.
- The live-state-label pattern itself is not mechanically guarded. This surface was fixed because it quotes money; `src/components/ServerlessEstimatePanel.tsx` renders a preview the same way and would need the same treatment if it ever carries a number plus a label.
