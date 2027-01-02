---
status: accepted
date: 2026-12-04
consolidates:
  - "0031"
  - "0032"
  - "0033"
  - "0034"
  - "0035"
  - "0036"
---

# Frontend ADR-0555: Fonts, runtime DNS, security headers, and SPA delivery

## Context

This domain record consolidates ADR-0031 through ADR-0036. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0031 — Self-hosted font delivery.** Serve local subset woff2 files with swap and system fallbacks, without preloads or extra first-screen requests. The older 58KB/326-glyph serif figures are stale; the current declaration is 61KB/331 glyphs.
- **ADR-0032 — Runtime upstream DNS resolution.** Resolve upstream at request time through Docker DNS 127.0.0.11; unresolved backends yield 502 rather than nginx startup failure.
- **ADR-0033 — HSTS only at the TLS termination point.** Leave HSTS disabled for HTTP-only or upstream-terminated TLS and enable it explicitly when nginx terminates TLS.
- **ADR-0034 — Source maps remain private build artifacts.** Keep maps in the image while returning 404 for public map requests.
- **ADR-0035 — SPA HTML cache and header inheritance contract.** Serve HTML and fallback documents no-cache, keep hashed assets immutable, and repeat required headers in child locations that add headers.
- **ADR-0036 — SPA fallback preserves real root assets.** Serve real root assets directly with no-cache and use exact index locations only for fallback documents.

## Consequences

- **ADR-0031:** Asset changes must preserve coverage, swap and fallback behavior; comment metadata is descriptive, not authoritative.
- **ADR-0032:** Startup order is decoupled, while DNS/network failures remain visible per request.
- **ADR-0033:** Wrong-topology HSTS can force clients onto an unsupported scheme; TLS changes require revisiting it.
- **ADR-0034:** Debugging can use image artifacts without expanding the public surface; map routing changes must preserve 404.
- **ADR-0035:** Cached HTML can poison fetches or pin stale shells; child headers can silently drop inherited policy.
- **ADR-0036:** New public assets must stay outside the fallback; ordering changes can hide files or serve wrong content types.

