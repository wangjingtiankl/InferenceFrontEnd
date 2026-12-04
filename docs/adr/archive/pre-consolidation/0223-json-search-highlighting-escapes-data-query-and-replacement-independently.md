---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0223-json-search-highlighting-escapes-data-query-and-replacement-independently.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9148a135072c7a84bc8528f1dd0a3e249553ab3ddbd53c519ceed98189f10d3c
---

# Frontend ADR-0223: JSON search highlighting escapes data, query, and replacement independently

## Context

JsonViewer owns the repository’s only dangerouslySetInnerHTML sink.

## Decision

HTML-escape JSON before regex replacement, escape query metacharacters, and insert only a constant mark string. Keep &<> escaping bounded to element content and do not reorder.

## Consequences

Search highlighting cannot turn JSON or user input into executable markup.

See [archived source comments](archive/source-comments/0223-json-search-highlighting-escapes-data-query-and-replacement-independently.md).
