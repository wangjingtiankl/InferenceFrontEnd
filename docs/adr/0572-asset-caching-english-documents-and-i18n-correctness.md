---
status: accepted
date: 2026-12-04
consolidates:
  - "0133"
  - "0134"
  - "0135"
  - "0136"
  - "0137"
  - "0138"
---

# Frontend ADR-0572: Asset caching, English documents, and i18n correctness

## Context

This domain record consolidates ADR-0133 through ADR-0138. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0133 — Development and compose proxy parity.** Both edges must cover exactly /api plus /health and /ready, use boundary-anchored matching, and never swallow a console page such as /api-keys; no Accept-header disambiguation is needed.
- **ADR-0134 — Hashed assets alone are immutable.** Serve the HTML shell and SPA fallback with no-cache and reserve immutable caching for hashed /assets/ files, with missing assets failing closed.
- **ADR-0135 — English routes require the English document.** Serve /en/* from en/index.html and keep both HTML documents revalidating; guard the compose nginx and production Caddy configurations independently.
- **ADR-0136 — Locale storage fails soft.** Treat unavailable storage, including SSR and private-mode failures, as a missing preference rather than a startup or rendering error.
- **ADR-0137 — Interpolation counts must render.** Require count-based translations to print the number, and separately guard the two-number current/max resume message that the generic count guard cannot see.
- **ADR-0138 — Dead-key detection models real i18next reads.** Count literal paths, plural bases, dynamic template prefixes, and whole-object parent reads as wired, while stripping comments from the source corpus.

## Consequences

- **ADR-0133:** API requests cannot fall through to the SPA as HTML, hard navigation to pages cannot hit the backend, and development and compose behavior cannot drift. See [archived source comments](archive/source-comments/0133-development-and-compose-proxy-parity.md).
- **ADR-0134:** Unhashed root files revalidate across deploys while content-hashed assets can be cached indefinitely. See [archived source comments](archive/source-comments/0134-hashed-assets-alone-are-immutable.md).
- **ADR-0135:** English readers receive English tab titles and share previews instead of the Chinese shell. See [archived source comments](archive/source-comments/0135-english-routes-require-the-english-document.md).
- **ADR-0136:** The application still resolves a navigator or fallback locale when persistence is unavailable. See [archived source comments](archive/source-comments/0136-locale-storage-fails-soft.md).
- **ADR-0137:** A missing placeholder cannot silently turn a numeric choice or quota into unit-only or numberless copy. See [archived source comments](archive/source-comments/0137-interpolation-counts-must-render.md).
- **ADR-0138:** The guard finds genuinely unused copy without letting comments, plural suffixes, dynamic prefixes, or returnObjects reads create false positives. See [archived source comments](archive/source-comments/0138-dead-key-detection-models-real-i18next-reads.md).

## Sources

- [ADR-0133 — Development and compose proxy parity](archive/pre-consolidation/0133-development-and-compose-proxy-parity.md)
- [ADR-0134 — Hashed assets alone are immutable](archive/pre-consolidation/0134-hashed-assets-alone-are-immutable.md)
- [ADR-0135 — English routes require the English document](archive/pre-consolidation/0135-english-routes-require-the-english-document.md)
- [ADR-0136 — Locale storage fails soft](archive/pre-consolidation/0136-locale-storage-fails-soft.md)
- [ADR-0137 — Interpolation counts must render](archive/pre-consolidation/0137-interpolation-counts-must-render.md)
- [ADR-0138 — Dead-key detection models real i18next reads](archive/pre-consolidation/0138-dead-key-detection-models-real-i18next-reads.md)
