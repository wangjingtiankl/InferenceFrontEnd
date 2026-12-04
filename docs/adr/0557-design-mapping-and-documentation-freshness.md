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

This domain record consolidates ADR-0043 through ADR-0048. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0043 — Design-token key and radius mapping.** Map named radii explicitly, default other keys to --${key}, use the enterprise-raised fallback, and exclude default steps and rounded-full.
- **ADR-0044 — Documentation guard policy.** Fail on invalid/non-ancestor stamps, unverified body edits, broken links and unapproved strike text; warn on stale stamps/missing paths, honor backend/retired scope, and resolve unique suffix paths.
- **ADR-0045 — Declared-retired documentation paths.** Allow paths-retired declarations matched by basename/suffix so intentional names report as declared facts.
- **ADR-0046 — Body-only normalized freshness comparison.** Strip frontmatter and normalize line endings before comparing bodies.
- **ADR-0047 — Commit ancestry rule for verification stamps.** Compare the body commit parent with verified-against; accept a later stamp containing the edit, but reject an older stamp with no later verification.
- **ADR-0048 — Working-tree documentation verification.** Require its verified-against stamp to name current HEAD.

## Consequences

- **ADR-0043:** Renames require mapping updates; the fallback is a compatibility bridge, not general fuzzy matching. See [archived source comments](archive/source-comments/0043-design-token-key-and-radius-mapping.md).
- **ADR-0044:** Body changes require re-verification; status point-in-time files receive explicit exemptions rather than being treated as current truth. See [archived source comments](archive/source-comments/0044-documentation-guard-policy.md).
- **ADR-0045:** The exemption must be explicit; undeclared missing paths retain their normal severity and ambiguity still needs resolution. See [archived source comments](archive/source-comments/0045-declared-retired-documentation-paths.md).
- **ADR-0046:** Raw bytes would flag CRLF docs; including frontmatter would hide valid stamp-only verification. See [archived source comments](archive/source-comments/0046-body-only-normalized-freshness-comparison.md).
- **ADR-0047:** Amend-safe parent comparison and stamp-only follow-ups are valid; stale stamps correctly fail. See [archived source comments](archive/source-comments/0047-commit-ancestry-rule-for-verification-stamps.md).
- **ADR-0048:** Substantive local doc edits need a refreshed stamp or the working tree is unverified. See [archived source comments](archive/source-comments/0048-working-tree-documentation-verification.md).

## Sources

- [ADR-0043 — Design-token key and radius mapping](archive/pre-consolidation/0043-design-token-key-and-radius-mapping.md)
- [ADR-0044 — Documentation guard policy](archive/pre-consolidation/0044-documentation-guard-policy.md)
- [ADR-0045 — Declared-retired documentation paths](archive/pre-consolidation/0045-declared-retired-documentation-paths.md)
- [ADR-0046 — Body-only normalized freshness comparison](archive/pre-consolidation/0046-body-only-normalized-freshness-comparison.md)
- [ADR-0047 — Commit ancestry rule for verification stamps](archive/pre-consolidation/0047-commit-ancestry-rule-for-verification-stamps.md)
- [ADR-0048 — Working-tree documentation verification](archive/pre-consolidation/0048-working-tree-documentation-verification.md)
