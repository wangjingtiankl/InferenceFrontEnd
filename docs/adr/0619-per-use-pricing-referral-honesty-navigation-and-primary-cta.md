---
status: accepted
date: 2026-12-04
consolidates:
  - "0415"
  - "0416"
  - "0417"
  - "0418"
  - "0419"
  - "0420"
---

# Frontend ADR-0619: Per-use pricing, referral honesty, navigation, and primary CTA

## Context

This domain record consolidates ADR-0415 through ADR-0420. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0415 — Per-use pricing cards expose billing shape without unimplemented amounts.** Show verifiable billing fields and usage shape; omit amount claims that the generated rate card does not support.
- **ADR-0416 — Public pricing visual layout keeps model groups and notes scannable.** Use a consistent group grid and compact note/menu treatment so related prices stay together and secondary controls do not compete with the offer.
- **ADR-0417 — Public pricing terms, CTA, and referral behavior remain honest.** Keep legal/usage terms next to the relevant offer, use the shared primary CTA, and avoid retriggering referral binding for signed-in users.
- **ADR-0418 — Landing shared cards use hover as progressive enhancement.** Apply hover lift only as an optional enhancement and retain a stable resting state for touch, keyboard, and reduced-motion users.
- **ADR-0419 — Signed-out signup attribution is recorded once.** Record acquisition attribution for signed-out registration, but do not retrigger referral binding for an authenticated user.
- **ADR-0420 — Landing primary CTA branches on authentication and registration state.** Signed-in users are sent to create a deployment; signed-out users are sent to registration. Disable the signed-out action when authentication or registration is closed while retaining the correct label.

## Consequences

- **ADR-0415:** The cards explain how billing works without publishing fabricated per-use prices. See [archived source comments](archive/source-comments/0415-per-use-pricing-cards-expose-billing-shape-without-unimplemented-amounts.md).
- **ADR-0416:** The dense public rate card remains readable on desktop and mobile. See [archived source comments](archive/source-comments/0416-public-pricing-visual-layout-keeps-model-groups-and-notes-scannable.md).
- **ADR-0417:** Conversion actions respect authentication state and acquisition attribution without overstating offer guarantees. See [archived source comments](archive/source-comments/0417-public-pricing-terms-cta-and-referral-behavior-remain-honest.md).
- **ADR-0418:** Cards remain readable and operable without pointer hover. See [archived source comments](archive/source-comments/0418-landing-shared-cards-use-hover-as-progressive-enhancement.md).
- **ADR-0419:** Referral state remains stable and navigation does not overwrite an existing user attribution. See [archived source comments](archive/source-comments/0419-signed-out-signup-attribution-is-recorded-once.md).
- **ADR-0420:** All landing CTAs route consistently and do not offer an unavailable signup flow. See [archived source comments](archive/source-comments/0420-landing-primary-cta-branches-on-authentication-and-registration-state.md).

## Sources

- [ADR-0415 — Per-use pricing cards expose billing shape without unimplemented amounts](archive/pre-consolidation/0415-per-use-pricing-cards-expose-billing-shape-without-unimplemented-amounts.md)
- [ADR-0416 — Public pricing visual layout keeps model groups and notes scannable](archive/pre-consolidation/0416-public-pricing-visual-layout-keeps-model-groups-and-notes-scannable.md)
- [ADR-0417 — Public pricing terms, CTA, and referral behavior remain honest](archive/pre-consolidation/0417-public-pricing-terms-cta-and-referral-behavior-remain-honest.md)
- [ADR-0418 — Landing shared cards use hover as progressive enhancement](archive/pre-consolidation/0418-landing-shared-cards-use-hover-as-progressive-enhancement.md)
- [ADR-0419 — Signed-out signup attribution is recorded once](archive/pre-consolidation/0419-signed-out-signup-attribution-is-recorded-once.md)
- [ADR-0420 — Landing primary CTA branches on authentication and registration state](archive/pre-consolidation/0420-landing-primary-cta-branches-on-authentication-and-registration-state.md)
