---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0159-detection-results-are-required-where-the-ui-dereferences-them.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 76aacc41e98659982f406b2da417d1b5576cf1dfd822646848d9801018ea4200
---

# Frontend ADR-0159: Detection results are required where the UI dereferences them

## Context

DetectionResult refines an all-optional generated schema.

## Decision

Require family and confidence, preserve the wire null union, and leave genuinely optional detection metadata optional.

## Consequences

Confidence rendering cannot receive undefined from a response the UI assumes has been detected.

See [archived source comments](archive/source-comments/0159-detection-results-are-required-where-the-ui-dereferences-them.md).
