---
status: accepted
date: 2026-12-04
consolidates:
  - "0043"
  - "0044"
  - "0045"
  - "0046"
  - "0047"
  - "0048"
---

# Frontend ADR-0557: Design mapping and documentation freshness

## Context

This domain record consolidates ADR-0043 through ADR-0048. The originals were extracted from source comments on 2026-11-28. Full pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

## Decision

- **ADR-0043 — (Retired by `8ce202b`) Design-token key and radius mapping.** Retired when `DESIGN.md` and `scripts/check-design-tokens.mjs` were removed.
- **ADR-0044 — (Superseded by simplified `scripts/check-docs.mjs`) Documentation guard policy.** Originally checked SHA stamps, body-edit ancestry, links, and strike text. Simplified to deterministic link/path/budget/ADR-index/strike checks without commit-distance stamps.
- **ADR-0045 — Declared-retired documentation paths.** Allow paths-retired declarations matched by basename/suffix so intentional names report as declared facts.
- **ADR-0046 — (Superseded by simplified `scripts/check-docs.mjs`) Body-only normalized freshness comparison.** Retired with SHA freshness checks.
- **ADR-0047 — (Superseded by simplified `scripts/check-docs.mjs`) Commit ancestry rule for verification stamps.** Retired with SHA freshness checks.
- **ADR-0048 — (Superseded by simplified `scripts/check-docs.mjs`) Working-tree documentation verification.** Retired with SHA freshness checks.

## Consequences

- **ADR-0043:** Retired by `8ce202b`; no markdown design-token mapping script remains.
- **ADR-0044:** Superseded; `scripts/check-docs.mjs` enforces structural integrity (links, referenced paths, budgets, ADR index, strike markup) without commit-stamp churn.
- **ADR-0045:** The exemption must be explicit; undeclared missing paths retain their normal severity and ambiguity still needs resolution.
- **ADR-0046:** Superseded with ADR-0044.
- **ADR-0047:** Superseded with ADR-0044.
- **ADR-0048:** Superseded with ADR-0044.

