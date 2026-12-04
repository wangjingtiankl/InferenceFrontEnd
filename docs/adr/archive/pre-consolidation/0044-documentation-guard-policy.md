---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0044-documentation-guard-policy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 963c89f3841d4c001ea870118c2431ec3b22014984fc8ff6f940e7afe9fe7fd8
---

# Frontend ADR-0044: Documentation guard policy

## Context

Docs are an agent prompt surface, so freshness, links and current-truth wording are enforced.

## Decision

Fail on invalid/non-ancestor stamps, unverified body edits, broken links and unapproved strike text; warn on stale stamps/missing paths, honor backend/retired scope, and resolve unique suffix paths.

## Consequences

Body changes require re-verification; status point-in-time files receive explicit exemptions rather than being treated as current truth.

See [archived source comments](archive/source-comments/0044-documentation-guard-policy.md).
