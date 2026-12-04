---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0044-documentation-guard-policy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f7621a513d0fba2a9c84b055d2b0569c9164677b4446ba89fd7ba1119c497d5a
---

# Frontend ADR-0044: Documentation guard policy

## Context

Docs are an agent prompt surface, so freshness, links and current-truth wording are enforced.

## Decision

Fail on invalid/non-ancestor stamps, unverified body edits, broken links and unapproved strike text; warn on stale stamps/missing paths, honor backend/retired scope, and resolve unique suffix paths.

## Consequences

Body changes require re-verification; status point-in-time files receive explicit exemptions rather than being treated as current truth.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `scripts/check-docs.mjs:3`, `scripts/check-docs.mjs:4`, `scripts/check-docs.mjs:5`, `scripts/check-docs.mjs:6`, `scripts/check-docs.mjs:7`, `scripts/check-docs.mjs:8`, `scripts/check-docs.mjs:9`, `scripts/check-docs.mjs:10`

```text
// Errors (exit 1): verified-against not 40-hex / not a HEAD ancestor; a doc's BODY changed
//   after its stamp (the stamp is a lie — re-verify and bump it); markdown-link target missing;
//   legacy strike markup (~~) in a truth surface — rewrite to current truth, keep history in git/ADRs.
// Warnings (exit 0 unless DOC_STRICT=1): stamp > DOC_STALE_COMMITS behind HEAD (point-in-time records exempt); repo path not found.
// Info (never fails): `docs/…` paths (convention: backend repo) or files declaring `paths-scope: backend`;
//   a path the doc declares retired (`paths-retired:`).
// Exempt from the ~~ ban: `status:`-frontmatter point-in-time records (docs/archive/ is never scanned).
// Bare filenames and suffix paths resolve via a unique-match index over the repo (badge.tsx → src/components/ui/badge.tsx).
```
