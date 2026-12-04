---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0332-inference-lines-use-one-identity-guarded-keyset-walk.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: e40f66d1aa1fd64bff43a083c3658ca3829af094d7bf60a42c8457ef32f72590
---

# Frontend ADR-0332: Inference lines use one identity-guarded keyset walk

## Context

A filter or org change during an in-flight load-more previously mixed rows and cursors from different tables. Cursor and snapshot are meaningful only as a pair.

## Decision

Keep one shared keyset-walk owner, include org, filters and date window in walk identity, store cursor and snapshot together, and drop responses for obsolete walks.

## Consequences

Page one and load-more remain one consistent upper-bounded walk, and late responses cannot overwrite the current table or cursor.

See [archived source comments](archive/source-comments/0332-inference-lines-use-one-identity-guarded-keyset-walk.md).
