---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0333-partial-deployment-windows-understate-inference-line-sums.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 1956d263fc4e67f6747a4dfcf12cc932bd8472b5ef6441022db7939513251352
---

# Frontend ADR-0333: Partial deployment windows understate inference line sums

## Context

A requested billing window can begin before the deployment marker represented by the line feed.

## Decision

Mark such windows partial and treat their line sum as an understatement of the aggregate for that span.

## Consequences

The UI must not present a partial line sum as a complete usage total.

See [archived source comments](archive/source-comments/0333-partial-deployment-windows-understate-inference-line-sums.md).
