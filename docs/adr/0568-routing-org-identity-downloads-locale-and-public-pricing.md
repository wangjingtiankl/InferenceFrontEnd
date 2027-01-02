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

This domain record consolidates ADR-0109 through ADR-0114. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0109 — Route manifest ownership and mobile reachability.** Keep one ordered route manifest, derive all navigation surfaces from it, and place the wide Playground entry in mobile overflow to preserve reachability on narrow viewports.
- **ADR-0110 — UUID organization identity boundary.** Use one UUID-shape predicate across store rehydration, telemetry, and mock admission, and never send an org id that cannot be answered.
- **ADR-0111 — Presigned download egress contract.** Fetch directly without cookies or envelope peeling, stream into a Blob, preserve originalPath through a download anchor, report progress and typed failures, and wait through Chromium's handoff before revoking the object URL.
- **ADR-0112 — Public route locale contract.** Maintain one public-path registry, derive URL language and localized public targets from it, and leave console targets unchanged.
- **ADR-0113 — Generated public rate card and machine-fact boundary.** Use the generated rate card as the only price source, publish no price for unmeasured workloads, round declarations upward, derive starting prices and content-anchored edition dates from the artifact, and ban machine facts from public source, locale keys, and inline fallback copy.
- **ADR-0114 — Public self-host calculator assumptions.** Accept one reader-supplied monthly cost, keep six auditable cost lines with derived idle cost excluded from cash totals, use fixed monthly comparison regardless of selected tier, and emit a ratio only when self-host cash meets or exceeds the published monthly price.

## Consequences

- **ADR-0109:** Adding a route updates every navigation surface, display order follows the job workflow, and no visible route disappears from mobile chrome.
- **ADR-0110:** Malformed ids fail before network use, foreign-org and stale-session cases remain distinguishable, and mock behavior matches production admission rules.
- **ADR-0111:** Downloads keep human filenames, credentials never ride to the bucket, aborts remain aborts, CORS failures are explicit rather than hidden by direct-link fallback, and cleanup does not cancel Chromium downloads.
- **ADR-0112:** Auth gates, public links, hreflang behavior, and language switching agree on which routes are public and when /en is required.
- **ADR-0113:** Public surfaces cannot diverge or guess prices, readers can identify the cached price edition, and internal GPU bands or shadow SKU data cannot leak into the public bundle.
- **ADR-0114:** The calculator performs no capacity inference or machine lookup, missing and invalid inputs show no total rather than zero or NaN, and every displayed multiple can be recomputed from disclosed assumptions.

