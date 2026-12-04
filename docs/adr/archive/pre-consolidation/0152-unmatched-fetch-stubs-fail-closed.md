---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0152-unmatched-fetch-stubs-fail-closed.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: eb67e9f0bf9547e2b513b73c4135a31370196b31c85fc3637e08fe7f841110d3
---

# Frontend ADR-0152: Unmatched fetch stubs fail closed

## Context

stubFetch installs a URL-dispatching global fetch double.

## Decision

Return 404 for an unmatched route instead of a silent successful response.

## Consequences

A missing stub cannot turn a request that should fail into a green but meaningless assertion.

See [archived source comments](archive/source-comments/0152-unmatched-fetch-stubs-fail-closed.md).
