---
status: accepted
date: 2026-12-04
consolidates:
  - "0091"
  - "0092"
  - "0093"
  - "0094"
  - "0095"
  - "0096"
---

# Frontend ADR-0565: Layout, mock isolation, referral, and transport contracts

## Context

This domain record consolidates ADR-0091 through ADR-0096. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0091 — Table rows avoid cross-browser transforms.** Animate table rows with opacity-only stagger aligned to list-motion delays.
- **ADR-0092 — Semantic type scale and shared eyebrow.** Keep the semantic title tier, 11px minimum labels and shared mono lowercase eyebrow in Tailwind.
- **ADR-0093 — Mock demo-key injection is mock-only.** Inject the seeded demo key only when VITE_MOCK=true and inject empty for a real backend.
- **ADR-0094 — Mock-mode UI strip is excluded from tests.** Force the dev-only mock strip false under tests regardless of environment defaults.
- **ADR-0095 — Referral attribution and deposit-gated binding.** Keep attribution inputs narrow and privacy-preserving; let the backend own reward settlement and binding idempotency. Treat storage and the browser latch as best-effort, and render definitive referral answers as calm state rather than errors.
- **ADR-0096 — Control-plane and gateway transport contracts.** Own URL joining, auth refresh, typed error normalization, and SSE parsing centrally. Peel only deterministic data envelopes, stop at the success-envelope boundary, preserve domain fields and sibling payloads, and leave endpoint-specific wrapper digging to resource modules.

## Consequences

- **ADR-0091:** Tables retain reliable entrance motion; transforms would reintroduce Safari defects. See [archived source comments](archive/source-comments/0091-table-rows-avoid-cross-browser-transforms.md).
- **ADR-0092:** Typography changes preserve hierarchy and cross-surface consistency; historical numbers are not current tokens. See [archived source comments](archive/source-comments/0092-semantic-type-scale-and-shared-eyebrow.md).
- **ADR-0093:** Mock use is frictionless without shipping a demo credential to production. See [archived source comments](archive/source-comments/0093-mock-demo-key-injection-is-mock-only.md).
- **ADR-0094:** Tests see production-like chrome; real dev mock mode remains visibly labeled. See [archived source comments](archive/source-comments/0094-mock-mode-ui-strip-is-excluded-from-tests.md).
- **ADR-0095:** No signup credit is invented client-side, malformed or free-form tracking input is discarded, unavailable storage cannot block a valid bind, and repeat calls cannot create repeat rewards. See [archived source comments](archive/source-comments/0095-referral-attribution-and-deposit-gated-binding.md).
- **ADR-0096:** Call sites cannot double-prefix /api, leak cookies to arbitrary origins, silently lose payload siblings, or invent wire shapes. Cold-start and rate-limit policy remains above the transport, and the resource boundary is mechanically enforced. See [archived source comments](archive/source-comments/0096-control-plane-and-gateway-transport-contracts.md).

## Sources

- [ADR-0091 — Table rows avoid cross-browser transforms](archive/pre-consolidation/0091-table-rows-avoid-cross-browser-transforms.md)
- [ADR-0092 — Semantic type scale and shared eyebrow](archive/pre-consolidation/0092-semantic-type-scale-and-shared-eyebrow.md)
- [ADR-0093 — Mock demo-key injection is mock-only](archive/pre-consolidation/0093-mock-demo-key-injection-is-mock-only.md)
- [ADR-0094 — Mock-mode UI strip is excluded from tests](archive/pre-consolidation/0094-mock-mode-ui-strip-is-excluded-from-tests.md)
- [ADR-0095 — Referral attribution and deposit-gated binding](archive/pre-consolidation/0095-referral-attribution-and-deposit-gated-binding.md)
- [ADR-0096 — Control-plane and gateway transport contracts](archive/pre-consolidation/0096-control-plane-and-gateway-transport-contracts.md)
