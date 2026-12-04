---
status: accepted
date: 2026-12-04
consolidates:
  - "0037"
  - "0038"
  - "0039"
  - "0040"
  - "0041"
  - "0042"
---

# Frontend ADR-0556: Proxy boundaries, dependency policy, icons, and design mirror

## Context

This domain record consolidates ADR-0037 through ADR-0042. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0037 — Boundary-anchored API proxy contract.** Mirror ^/api(?:[/?]|$), ^/health(?:[/?]|$) and ^/ready(?:[/?]|$) in Vite and preserve same-origin cookies or credentialed CORS.
- **ADR-0038 — Patched undici line for the test dependency chain.** Override undici to the patched line despite being test-only so pnpm audit stays clean.
- **ADR-0039 — Apple touch icon uses an unrounded full-bleed tile.** Screenshot the 180x180 source without pre-rounded corners, using #111113 and the scaled inline mark geometry.
- **ADR-0040 — Standalone Open Graph card source contract.** Keep reproducible 1200x630 sources, raw brand hex outside app tokens, bold sans CJK for preview stability, and bottom corners reserved for the title block.
- **ADR-0041 — Design-token documentation mirror gate.** Require every mirrored DESIGN.md token to exist at the same value in src/index.css.
- **ADR-0042 — Design mirror scope and exclusions.** Check only documented colors and four named radii; omit aliases, motion/private tokens, typography and spacing.

## Consequences

- **ADR-0037:** Proxy changes require nginx and edge tests together; unanchored prefixes can send console pages to the backend. See [archived source comments](archive/source-comments/0037-boundary-anchored-api-proxy-contract.md).
- **ADR-0038:** Keep the override until the upstream chain adopts a patch; removing it early reintroduces advisory failures. See [archived source comments](archive/source-comments/0038-patched-undici-line-for-the-test-dependency-chain.md).
- **ADR-0039:** Pre-rounding double-masks the icon; favicon changes require regenerating the touch icon. See [archived source comments](archive/source-comments/0039-apple-touch-icon-uses-an-unrounded-full-bleed-tile.md).
- **ADR-0040:** Copy/font/brand changes require regenerating both cards; app token changes do not propagate automatically. See [archived source comments](archive/source-comments/0040-standalone-open-graph-card-source-contract.md).
- **ADR-0041:** CSS token edits must update the mirror; the gate is intentionally one-way. See [archived source comments](archive/source-comments/0041-design-token-documentation-mirror-gate.md).
- **ADR-0042:** New mirrored entries expand the contract; checking non-mirrored scales would create false failures. See [archived source comments](archive/source-comments/0042-design-mirror-scope-and-exclusions.md).

## Sources

- [ADR-0037 — Boundary-anchored API proxy contract](archive/pre-consolidation/0037-boundary-anchored-api-proxy-contract.md)
- [ADR-0038 — Patched undici line for the test dependency chain](archive/pre-consolidation/0038-patched-undici-line-for-the-test-dependency-chain.md)
- [ADR-0039 — Apple touch icon uses an unrounded full-bleed tile](archive/pre-consolidation/0039-apple-touch-icon-uses-an-unrounded-full-bleed-tile.md)
- [ADR-0040 — Standalone Open Graph card source contract](archive/pre-consolidation/0040-standalone-open-graph-card-source-contract.md)
- [ADR-0041 — Design-token documentation mirror gate](archive/pre-consolidation/0041-design-token-documentation-mirror-gate.md)
- [ADR-0042 — Design mirror scope and exclusions](archive/pre-consolidation/0042-design-mirror-scope-and-exclusions.md)
