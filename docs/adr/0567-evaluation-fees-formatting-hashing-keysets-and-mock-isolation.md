---
status: accepted
date: 2026-12-04
consolidates:
  - "0103"
  - "0104"
  - "0105"
  - "0106"
  - "0107"
  - "0108"
---

# Frontend ADR-0567: Evaluation fees, formatting, hashing, keysets, and mock isolation

## Context

This domain record consolidates ADR-0103 through ADR-0108. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0103 — Customer charged evaluation fee semantics.** Use settled or accrued customer charges as the one fee amount and mark a failed run partially charged only when its charged amount is strictly greater than zero.
- **ADR-0104 — Shared display formatting and clipboard conventions.** Keep formatters pure and shared, preserve full identifiers in tooltips while shortening display values, show dates in the user locale and timezone, cache locale-specific relative-time formatters, and route clipboard writes through one non-throwing compatibility helper.
- **ADR-0105 — Generated operator GPU band ledger.** Read rates and ordering only from the generated backend artifact, preserve stable tie ordering, and test structural invariants rather than duplicating prices.
- **ADR-0106 — Bounded-memory content hashing.** Hash fixed-size Blob slices incrementally in a worker when available, share the same pure loop with the fallback, and verify equivalence with WebCrypto.
- **ADR-0107 — Keyset walk identity guard.** Give each walk an identity derived from all list-defining inputs and allow a response to mutate only the still-current walk; carry payload and restart state with that identity.
- **ADR-0108 — Mock mode visibility and test isolation.** Derive the flag from the build definition, force it off during tests, and expose an unambiguous console badge when mock mode is active.

## Consequences

- **ADR-0103:** Zero-debit failures are not labeled as charged, partially charged failures remain visible, and internal cost or quote data never reaches the tenant-facing fee slot. See [archived source comments](archive/source-comments/0103-customer-charged-evaluation-fee-semantics.md).
- **ADR-0104:** Views remain self-consistent and localized, large values are readable, reduced-motion and non-secure-context behavior is predictable, and transport envelope peeling stays outside view helpers. See [archived source comments](archive/source-comments/0104-shared-display-formatting-and-clipboard-conventions.md).
- **ADR-0105:** There is one price-table owner, operator displays stay aligned with backend rates, and retired public band pricing cannot silently return. See [archived source comments](archive/source-comments/0105-generated-operator-gpu-band-ledger.md).
- **ADR-0106:** Memory stays bounded by chunk size, worker startup does not change the digest, and test or older environments without Worker still have a safe path. See [archived source comments](archive/source-comments/0106-bounded-memory-content-hashing.md).
- **ADR-0107:** Stale pages cannot mix rows under a new header or overwrite its cursor, while all shared list call sites use one collision-resistant implementation. See [archived source comments](archive/source-comments/0107-keyset-walk-identity-guard.md).
- **ADR-0108:** Developers are not misled by unchanged backend data or mock-backed screenshots, and tests cannot accidentally exercise the ambient mock flag. See [archived source comments](archive/source-comments/0108-mock-mode-visibility-and-test-isolation.md).

## Sources

- [ADR-0103 — Customer charged evaluation fee semantics](archive/pre-consolidation/0103-customer-charged-evaluation-fee-semantics.md)
- [ADR-0104 — Shared display formatting and clipboard conventions](archive/pre-consolidation/0104-shared-display-formatting-and-clipboard-conventions.md)
- [ADR-0105 — Generated operator GPU band ledger](archive/pre-consolidation/0105-generated-operator-gpu-band-ledger.md)
- [ADR-0106 — Bounded-memory content hashing](archive/pre-consolidation/0106-bounded-memory-content-hashing.md)
- [ADR-0107 — Keyset walk identity guard](archive/pre-consolidation/0107-keyset-walk-identity-guard.md)
- [ADR-0108 — Mock mode visibility and test isolation](archive/pre-consolidation/0108-mock-mode-visibility-and-test-isolation.md)
