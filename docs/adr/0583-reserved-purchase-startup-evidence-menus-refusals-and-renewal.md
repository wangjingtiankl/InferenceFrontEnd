---
status: accepted
date: 2026-12-04
consolidates:
  - "0199"
  - "0200"
  - "0201"
  - "0202"
  - "0203"
  - "0204"
---

# Frontend ADR-0583: Reserved purchase, startup evidence, menus, refusals, and renewal

## Context

This domain record consolidates ADR-0199 through ADR-0204. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0199 — Reserved purchase is requirement in and package out.** Accept only declared usage, return priced tiers or a 200 refusal body, purchase with the opaque quote handle as the idempotency key, replay byte-identical requests without a second debit, and start deployment server-side.
- **ADR-0200 — Reserved startup class and estimate are measured facts.** Compute hot only from attested replicas across every provider that can seat the arrangement, publish a P90 at the sample floor or an observed interval below it, and never invent estimatedReadyAt.
- **ADR-0201 — Reserved menus and refusals use platform-owned packets.** Offer only rungs from the same inverse used for quoting, return complete re-sendable alternatives, render empty-menu refusal packets without client composition, send no quote for an empty menu, and discriminate speech by absent contexts.
- **ADR-0202 — Reserved declarations have token and speech arms.** Let the model version determine the arm, use speedTps plus context for tokens and speedRtf without context for speech, and treat field presence rather than a kind flag as the discriminant.
- **ADR-0203 — Reserved refusal codes have distinct remedies.** Distinguish over-limit, no-measurement, no-capacity, and cold-start-over-budget; read the legacy capacity marker only under over_limit; never advise shrinking a valid declaration for capacity refusals; and treat unavailable as a platform decision rather than a warm-up state.
- **ADR-0204 — Reserved price and renewal are server-owned operations.** Return the bought endpoint tier table with 404 for unknown and 409 for non-prepaid rows; renew prepaid windows with observed reservedUntil as both CAS base and idempotency key.

## Consequences

- **ADR-0199:** No client machine choice or client-generated idempotency key can alter the purchased arrangement or cause a double charge. See [archived source comments](archive/source-comments/0199-reserved-purchase-is-requirement-in-and-package-out.md).
- **ADR-0200:** The declaration step can describe first-load risk without turning an anchorless quote into a false ready-time promise. See [archived source comments](archive/source-comments/0200-reserved-startup-class-and-estimate-are-measured-facts.md).
- **ADR-0201:** The console cannot invent a sellable rung, patch a declaration incorrectly, or compose advice that contradicts the platform. See [archived source comments](archive/source-comments/0201-reserved-menus-and-refusals-use-platform-owned-packets.md).
- **ADR-0202:** Callers cannot submit a context axis for speech or accidentally select an arm that disagrees with the version. See [archived source comments](archive/source-comments/0202-reserved-declarations-have-token-and-speech-arms.md).
- **ADR-0203:** The panel gives each refusal the correct remedy and does not turn sold-out capacity or an exceeded cold-start budget into misleading sizing advice. See [archived source comments](archive/source-comments/0203-reserved-refusal-codes-have-distinct-remedies.md).
- **ADR-0204:** The console cannot renew from a stale expiry, invent a client idempotency key, or read a price table for an ineligible deployment. See [archived source comments](archive/source-comments/0204-reserved-price-and-renewal-are-server-owned-operations.md).

## Sources

- [ADR-0199 — Reserved purchase is requirement in and package out](archive/pre-consolidation/0199-reserved-purchase-is-requirement-in-and-package-out.md)
- [ADR-0200 — Reserved startup class and estimate are measured facts](archive/pre-consolidation/0200-reserved-startup-class-and-estimate-are-measured-facts.md)
- [ADR-0201 — Reserved menus and refusals use platform-owned packets](archive/pre-consolidation/0201-reserved-menus-and-refusals-use-platform-owned-packets.md)
- [ADR-0202 — Reserved declarations have token and speech arms](archive/pre-consolidation/0202-reserved-declarations-have-token-and-speech-arms.md)
- [ADR-0203 — Reserved refusal codes have distinct remedies](archive/pre-consolidation/0203-reserved-refusal-codes-have-distinct-remedies.md)
- [ADR-0204 — Reserved price and renewal are server-owned operations](archive/pre-consolidation/0204-reserved-price-and-renewal-are-server-owned-operations.md)
