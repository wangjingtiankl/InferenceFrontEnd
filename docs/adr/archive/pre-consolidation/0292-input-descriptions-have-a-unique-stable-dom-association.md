---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0292-input-descriptions-have-a-unique-stable-dom-association.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: d6dfb44d2e191bb7dd4c98167fb184923901627985cea0eb2ace3a2ec3d3c570
---

# Frontend ADR-0292: Input descriptions have a unique stable DOM association

## Context

The input component supports helper and validation copy.

## Decision

Generate an id from useId and bind aria-describedby to the description only when present.

## Consequences

Descriptions are announced reliably without dangling relationships.

See [archived source comments](archive/source-comments/0292-input-descriptions-have-a-unique-stable-dom-association.md).
