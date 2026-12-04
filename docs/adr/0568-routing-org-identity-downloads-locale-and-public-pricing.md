---
status: accepted
date: 2026-12-04
consolidates:
  - "0109"
  - "0110"
  - "0111"
  - "0112"
  - "0113"
  - "0114"
---

# Frontend ADR-0568: Routing, org identity, downloads, locale, and public pricing

## Context

This domain record consolidates ADR-0109 through ADR-0114. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0109 — Route manifest ownership and mobile reachability.** Keep one ordered route manifest, derive all navigation surfaces from it, and place the wide Playground entry in mobile overflow to preserve reachability on narrow viewports.
- **ADR-0110 — UUID organization identity boundary.** Use one UUID-shape predicate across store rehydration, telemetry, and mock admission, and never send an org id that cannot be answered.
- **ADR-0111 — Presigned download egress contract.** Fetch directly without cookies or envelope peeling, stream into a Blob, preserve originalPath through a download anchor, report progress and typed failures, and wait through Chromium's handoff before revoking the object URL.
- **ADR-0112 — Public route locale contract.** Maintain one public-path registry, derive URL language and localized public targets from it, and leave console targets unchanged.
- **ADR-0113 — Generated public rate card and machine-fact boundary.** Use the generated rate card as the only price source, publish no price for unmeasured workloads, round declarations upward, derive starting prices and content-anchored edition dates from the artifact, and ban machine facts from public source, locale keys, and inline fallback copy.
- **ADR-0114 — Public self-host calculator assumptions.** Accept one reader-supplied monthly cost, keep six auditable cost lines with derived idle cost excluded from cash totals, use fixed monthly comparison regardless of selected tier, and emit a ratio only when self-host cash meets or exceeds the published monthly price.

## Consequences

- **ADR-0109:** Adding a route updates every navigation surface, display order follows the job workflow, and no visible route disappears from mobile chrome. See [archived source comments](archive/source-comments/0109-route-manifest-ownership-and-mobile-reachability.md).
- **ADR-0110:** Malformed ids fail before network use, foreign-org and stale-session cases remain distinguishable, and mock behavior matches production admission rules. See [archived source comments](archive/source-comments/0110-uuid-organization-identity-boundary.md).
- **ADR-0111:** Downloads keep human filenames, credentials never ride to the bucket, aborts remain aborts, CORS failures are explicit rather than hidden by direct-link fallback, and cleanup does not cancel Chromium downloads. See [archived source comments](archive/source-comments/0111-presigned-download-egress-contract.md).
- **ADR-0112:** Auth gates, public links, hreflang behavior, and language switching agree on which routes are public and when /en is required. See [archived source comments](archive/source-comments/0112-public-route-locale-contract.md).
- **ADR-0113:** Public surfaces cannot diverge or guess prices, readers can identify the cached price edition, and internal GPU bands or shadow SKU data cannot leak into the public bundle. See [archived source comments](archive/source-comments/0113-generated-public-rate-card-and-machine-fact-boundary.md).
- **ADR-0114:** The calculator performs no capacity inference or machine lookup, missing and invalid inputs show no total rather than zero or NaN, and every displayed multiple can be recomputed from disclosed assumptions. See [archived source comments](archive/source-comments/0114-public-self-host-calculator-assumptions.md).

## Sources

- [ADR-0109 — Route manifest ownership and mobile reachability](archive/pre-consolidation/0109-route-manifest-ownership-and-mobile-reachability.md)
- [ADR-0110 — UUID organization identity boundary](archive/pre-consolidation/0110-uuid-organization-identity-boundary.md)
- [ADR-0111 — Presigned download egress contract](archive/pre-consolidation/0111-presigned-download-egress-contract.md)
- [ADR-0112 — Public route locale contract](archive/pre-consolidation/0112-public-route-locale-contract.md)
- [ADR-0113 — Generated public rate card and machine-fact boundary](archive/pre-consolidation/0113-generated-public-rate-card-and-machine-fact-boundary.md)
- [ADR-0114 — Public self-host calculator assumptions](archive/pre-consolidation/0114-public-self-host-calculator-assumptions.md)
