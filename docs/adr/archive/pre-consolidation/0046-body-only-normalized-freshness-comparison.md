---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0046-body-only-normalized-freshness-comparison.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 5a21143dd4f3b20a6bd6ce0aef57739f9c73d47ce768af56839fc6208f29eb09
---

# Frontend ADR-0046: Body-only normalized freshness comparison

## Context

Freshness must distinguish body edits from stamp-only edits, and Git treats LF/CRLF as equivalent.

## Decision

Strip frontmatter and normalize line endings before comparing bodies.

## Consequences

Raw bytes would flag CRLF docs; including frontmatter would hide valid stamp-only verification.

See [archived source comments](archive/source-comments/0046-body-only-normalized-freshness-comparison.md).
