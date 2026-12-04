---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0107-keyset-walk-identity-guard.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a5542b4b932d4fc27cdadfced827b83688b365515ee512f6b706ea3446004774
---

# Frontend ADR-0107: Keyset walk identity guard

## Context

A load-more response can arrive after filters or organization context have changed, when its page belongs to a list no longer on screen.

## Decision

Give each walk an identity derived from all list-defining inputs and allow a response to mutate only the still-current walk; carry payload and restart state with that identity.

## Consequences

Stale pages cannot mix rows under a new header or overwrite its cursor, while all shared list call sites use one collision-resistant implementation.

See [archived source comments](archive/source-comments/0107-keyset-walk-identity-guard.md).
