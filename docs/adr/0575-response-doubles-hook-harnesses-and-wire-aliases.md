---
status: accepted
date: 2026-12-04
consolidates:
  - "0151"
  - "0152"
  - "0153"
  - "0154"
  - "0155"
  - "0156"
---

# Frontend ADR-0575: Response doubles, hook harnesses, and wire aliases

## Context

This domain record consolidates ADR-0151 through ADR-0156. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0151 — Response text and json must describe one body.** Serialize the same wire body for text() and json(), because the production error parser reads text once and probes JSON from that text.
- **ADR-0152 — Unmatched fetch stubs fail closed.** Return 404 for an unmatched route instead of a silent successful response.
- **ADR-0153 — Presigned uploads use an XHR double.** Provide a minimal XHR implementation for presigned PUT progress and expose instances for request assertions.
- **ADR-0154 — Minimal React hook harness replaces Testing Library.** Use React 19 act plus createRoot in jsdom and expose the latest hook return value.
- **ADR-0155 — Microtasks and macrotasks are flushed separately.** Use repeated microtask rounds for query resolution and a macrotask round for TanStack work that commits after a later render or key change.
- **ADR-0156 — Console wire aliases follow the generated contract.** Alias generated schemas where a true counterpart exists, keep backend Zod as the regeneration source, and use the shared lifecycle unions.

## Consequences

- **ADR-0151:** Tests cannot make the user-visible message differ from production by returning inconsistent text and object representations. See [archived source comments](archive/source-comments/0151-response-text-and-json-must-describe-one-body.md).
- **ADR-0152:** A missing stub cannot turn a request that should fail into a green but meaningless assertion. See [archived source comments](archive/source-comments/0152-unmatched-fetch-stubs-fail-closed.md).
- **ADR-0153:** Upload behavior can be tested without pretending jsdom has a real network upload transport. See [archived source comments](archive/source-comments/0153-presigned-uploads-use-an-xhr-double.md).
- **ADR-0154:** Page-hook tests have one small render lifecycle without adding a Testing Library dependency. See [archived source comments](archive/source-comments/0154-minimal-react-hook-harness-replaces-testing-library.md).
- **ADR-0155:** Async hook tests neither warn about unwrapped updates nor stop before query-driven rendering commits. See [archived source comments](archive/source-comments/0155-microtasks-and-macrotasks-are-flushed-separately.md).
- **ADR-0156:** Generated contract changes propagate broadly without maintaining duplicate state vocabularies. See [archived source comments](archive/source-comments/0156-console-wire-aliases-follow-the-generated-contract.md).

## Sources

- [ADR-0151 — Response text and json must describe one body](archive/pre-consolidation/0151-response-text-and-json-must-describe-one-body.md)
- [ADR-0152 — Unmatched fetch stubs fail closed](archive/pre-consolidation/0152-unmatched-fetch-stubs-fail-closed.md)
- [ADR-0153 — Presigned uploads use an XHR double](archive/pre-consolidation/0153-presigned-uploads-use-an-xhr-double.md)
- [ADR-0154 — Minimal React hook harness replaces Testing Library](archive/pre-consolidation/0154-minimal-react-hook-harness-replaces-testing-library.md)
- [ADR-0155 — Microtasks and macrotasks are flushed separately](archive/pre-consolidation/0155-microtasks-and-macrotasks-are-flushed-separately.md)
- [ADR-0156 — Console wire aliases follow the generated contract](archive/pre-consolidation/0156-console-wire-aliases-follow-the-generated-contract.md)
