---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0489-audit-reads-are-member-visible-read-only-filtered-and-keyset-paginated.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7e0cee4facb7d472bb9e261cb5eaf9c85da6a9cb5b852ae30cf911f7b4963087
---

# Frontend ADR-0489: Audit reads are member-visible, read-only, filtered, and keyset-paginated

## Context

The console consumes a seeded org ledger; production writes through mutation-audit middleware.

## Decision

Action is exact or family.* prefix; actor/resource fields are exact; after/before are inclusive instants; ULID id is the keyset cursor. total includes the cursor and shrinks after page one, nextCursor is the last id, and only org members read their ledger.

## Consequences

The UI must not treat later-page totals as global, foreign orgs fail closed, and no audit-write route exists.

See [archived source comments](archive/source-comments/0489-audit-reads-are-member-visible-read-only-filtered-and-keyset-paginated.md).
