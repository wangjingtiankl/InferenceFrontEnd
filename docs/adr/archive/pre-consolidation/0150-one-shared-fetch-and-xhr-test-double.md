---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0150-one-shared-fetch-and-xhr-test-double.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4db68c18784a8529dc6f69b7727d5310eea50f2aa9636181f3413792e912a43d
---

# Frontend ADR-0150: One shared fetch and XHR test double

## Context

src/test/fetch-stub.ts centralizes response shapes and global fetch installation.

## Decision

Keep wire-shape test doubles in one implementation and leave assertions in individual suites.

## Consequences

Transport tests cannot disagree about response shape because each suite invented a slightly different stub.

See [archived source comments](archive/source-comments/0150-one-shared-fetch-and-xhr-test-double.md).
