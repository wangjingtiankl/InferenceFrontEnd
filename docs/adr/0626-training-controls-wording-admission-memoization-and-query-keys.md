---
status: accepted
date: 2026-12-04
consolidates:
  - "0457"
  - "0458"
  - "0459"
  - "0460"
  - "0461"
  - "0462"
---

# Frontend ADR-0626: Training controls, wording, admission, memoization, and query keys

## Context

This domain record consolidates ADR-0457 through ADR-0462. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0457 — Advanced training controls stay outside the step accordion.** Keep advanced disclosures outside the accordion so editing a step cannot unmount user-entered advanced state; obsolete machine wording does not change this current layout constraint.
- **ADR-0458 — Training list wording and prices follow domain state.** Use domain-specific labels for current and historical jobs and retain historical price semantics rather than rewriting old rows to current pricing.
- **ADR-0459 — Training admission supports LoRA/QLoRA and measured bases up to 16B.** Offer LoRA then QLoRA in the current picker while tolerating older methods in historical rows. Treat parameterCount as billions and require a positive measured value no greater than 16B; hide undetected bases rather than guessing VRAM.
- **ADR-0460 — Training memoized empty collections use stable module identities.** Create module-level empty arrays for memoized defaults instead of allocating [] on each render.
- **ADR-0461 — Training list state probes preserve explicit empty and error states.** Probe explicit empty, error, and populated states separately rather than collapsing every zero-length result into no data.
- **ADR-0462 — Training query-key hierarchy supports scoped list invalidation.** Keep organization scope as the stable prefix and append filter identity so domain-level invalidation can cover every filtered list.

## Consequences

- **ADR-0457:** Selections survive step transitions and narrow/mobile form changes. See [archived source comments](archive/source-comments/0457-advanced-training-controls-stay-outside-the-step-accordion.md).
- **ADR-0458:** Users can distinguish job states and understand why older rows show different terms. See [archived source comments](archive/source-comments/0458-training-list-wording-and-prices-follow-domain-state.md).
- **ADR-0459:** The form does not invent hardware capability, unsupported methods are not offered, and old jobs remain renderable. See [archived source comments](archive/source-comments/0459-training-admission-supports-lora-qlora-and-measured-bases-up-to-16b.md).
- **ADR-0460:** Dependent memoization does not invalidate solely because a missing collection produced a fresh array. See [archived source comments](archive/source-comments/0460-training-memoized-empty-collections-use-stable-module-identities.md).
- **ADR-0461:** Users can distinguish a genuinely empty filter from a failed or not-yet-loaded query. See [archived source comments](archive/source-comments/0461-training-list-state-probes-preserve-explicit-empty-and-error-states.md).
- **ADR-0462:** Cache entries remain tenant-isolated while broad training mutations can refresh all relevant views. See [archived source comments](archive/source-comments/0462-training-query-key-hierarchy-supports-scoped-list-invalidation.md).

## Sources

- [ADR-0457 — Advanced training controls stay outside the step accordion](archive/pre-consolidation/0457-advanced-training-controls-stay-outside-the-step-accordion.md)
- [ADR-0458 — Training list wording and prices follow domain state](archive/pre-consolidation/0458-training-list-wording-and-prices-follow-domain-state.md)
- [ADR-0459 — Training admission supports LoRA/QLoRA and measured bases up to 16B](archive/pre-consolidation/0459-training-admission-supports-lora-qlora-and-measured-bases-up-to-16b.md)
- [ADR-0460 — Training memoized empty collections use stable module identities](archive/pre-consolidation/0460-training-memoized-empty-collections-use-stable-module-identities.md)
- [ADR-0461 — Training list state probes preserve explicit empty and error states](archive/pre-consolidation/0461-training-list-state-probes-preserve-explicit-empty-and-error-states.md)
- [ADR-0462 — Training query-key hierarchy supports scoped list invalidation](archive/pre-consolidation/0462-training-query-key-hierarchy-supports-scoped-list-invalidation.md)
