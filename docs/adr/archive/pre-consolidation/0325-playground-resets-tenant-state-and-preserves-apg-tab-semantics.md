---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0325-playground-resets-tenant-state-and-preserves-apg-tab-semantics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6dad47c968c284fb6a520fd782a65878c07096134755c5f1f6e69840caa1cd4d
---

# Frontend ADR-0325: Playground resets tenant state and preserves APG tab semantics

## Context

Playground holds credentials, deployment selection, streamed output, timers, and abort state across a multi-tab interface. Org switches and stream updates create isolation and accessibility hazards.

## Decision

Org changes remount the page to reset all tenant state atomically. Tabs use automatic activation with Arrow and Home/End behavior, both panels stay mounted while content mounts lazily behind enabled gates, error classification has one taxonomy owner, auto-follow reset uses a ref because the follow hook appears only after commit, and a single prioritized live region announces phase transitions rather than every token.

## Consequences

Credentials and output must never cross org boundaries, every tab aria-controls target must exist, keyboard focus and selection must move together, errors must outrank transient saved notices, and streaming counters must remain silent to avoid screen-reader storms.

See [archived source comments](archive/source-comments/0325-playground-resets-tenant-state-and-preserves-apg-tab-semantics.md).
