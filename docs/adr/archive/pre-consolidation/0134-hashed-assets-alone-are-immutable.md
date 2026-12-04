---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0134-hashed-assets-alone-are-immutable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4c3c4e59f69610d0264b3d039cabbd59c6fa80f557fc9bd35b6f258aac334160
---

# Frontend ADR-0134: Hashed assets alone are immutable

## Context

The nginx cache-contract assertions in src/edge-contract.test.ts.

## Decision

Serve the HTML shell and SPA fallback with no-cache and reserve immutable caching for hashed /assets/ files, with missing assets failing closed.

## Consequences

Unhashed root files revalidate across deploys while content-hashed assets can be cached indefinitely.

See [archived source comments](archive/source-comments/0134-hashed-assets-alone-are-immutable.md).
