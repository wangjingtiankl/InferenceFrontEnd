---
status: accepted
date: 2026-12-04
consolidates:
  - "0367"
  - "0368"
  - "0369"
  - "0370"
  - "0371"
  - "0372"
---

# Frontend ADR-0611: Gateway keys, clipboard, dashboard denominators, and reserved summaries

## Context

This domain record consolidates ADR-0367 through ADR-0372. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0367 — Revoking a gateway key clears the Playground copy.** Treat local revocation as part of the same security action: clear the stored API key and saved-pill state so a revoked secret cannot continue to be submitted.
- **ADR-0368 — Clipboard feedback follows the actual copy result.** Show copied feedback only after the clipboard promise resolves successfully; do not announce success optimistically.
- **ADR-0369 — Gateway key shape and masking do not assume a fixed platform prefix.** Validate a trimmed key by a conservative length and alphabet floor, not a hardcoded platform prefix. Mask using the actual delimiter and prefix so a public eight-character key prefix is not mistaken for a secret.
- **ADR-0370 — Dashboard balance and paid consumption use different denominators.** Exclude grant credits from the paid-credit denominator, subtract the current balance from paid credits, clamp at zero, and keep remaining balance visible before consumption. Do not equate grants or gross credits with paid spend.
- **ADR-0371 — Dashboard fetch failures remain visible when lists are empty.** Keep error and retry UI visible even when the corresponding list is empty; an empty list must not be rendered as a healthy no-data state.
- **ADR-0372 — Reserved deployment summaries promise purchase, not machine inventory.** Describe reserved capacity through the purchase promise and hide machine-specific labels that the public contract does not expose.

## Consequences

- **ADR-0367:** The Playground loses its prefilled credential immediately; another valid key must be supplied. Skipping local cleanup would leave a revoked secret usable until the server rejects it. See [archived source comments](archive/source-comments/0367-revoking-a-gateway-key-clears-the-playground-copy.md).
- **ADR-0368:** Denied clipboard access remains visibly uncopied, preventing users from believing a secret was placed on the clipboard. See [archived source comments](archive/source-comments/0368-clipboard-feedback-follows-the-actual-copy-result.md).
- **ADR-0369:** Production prefixes may change without frontend edits, malformed short values remain rejected, and copied/masked UI never guesses key structure. See [archived source comments](archive/source-comments/0369-gateway-key-shape-and-masking-do-not-assume-a-fixed-platform-prefix.md).
- **ADR-0370:** Users see wallet balance and paid consumption separately, grants cannot inflate or distort paid-spend percentages, and negative wallet states do not produce negative usage. See [archived source comments](archive/source-comments/0370-dashboard-balance-and-paid-consumption-use-different-denominators.md).
- **ADR-0371:** Users can diagnose and retry backend failures instead of mistaking a failed fetch for genuine inactivity. See [archived source comments](archive/source-comments/0371-dashboard-fetch-failures-remain-visible-when-lists-are-empty.md).
- **ADR-0372:** The UI cannot leak or imply undisclosed GPU/card inventory while preserving the older customer-facing terminology. See [archived source comments](archive/source-comments/0372-reserved-deployment-summaries-promise-purchase-not-machine-inventory.md).

## Sources

- [ADR-0367 — Revoking a gateway key clears the Playground copy](archive/pre-consolidation/0367-revoking-a-gateway-key-clears-the-playground-copy.md)
- [ADR-0368 — Clipboard feedback follows the actual copy result](archive/pre-consolidation/0368-clipboard-feedback-follows-the-actual-copy-result.md)
- [ADR-0369 — Gateway key shape and masking do not assume a fixed platform prefix](archive/pre-consolidation/0369-gateway-key-shape-and-masking-do-not-assume-a-fixed-platform-prefix.md)
- [ADR-0370 — Dashboard balance and paid consumption use different denominators](archive/pre-consolidation/0370-dashboard-balance-and-paid-consumption-use-different-denominators.md)
- [ADR-0371 — Dashboard fetch failures remain visible when lists are empty](archive/pre-consolidation/0371-dashboard-fetch-failures-remain-visible-when-lists-are-empty.md)
- [ADR-0372 — Reserved deployment summaries promise purchase, not machine inventory](archive/pre-consolidation/0372-reserved-deployment-summaries-promise-purchase-not-machine-inventory.md)
