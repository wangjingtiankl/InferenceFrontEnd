---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0354-optional-project-attribution-is-omitted-when-absent.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 6964e7dd8c1e76be3e1bef4b3086ab424b421ddcb0518d8b34d9bbf81ca47ad1
---

# Frontend ADR-0354: Optional project attribution is omitted when absent

## Context

A deployment may be attributed to a client project, but attribution is optional.

## Decision

Represent no selection as an empty value and omit projectId from the purchase body.

## Consequences

Unattributed deployments do not send an empty or invented project identifier.

See [archived source comments](archive/source-comments/0354-optional-project-attribution-is-omitted-when-absent.md).
