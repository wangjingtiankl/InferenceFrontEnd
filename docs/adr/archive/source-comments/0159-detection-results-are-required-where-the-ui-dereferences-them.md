---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0159-detection-results-are-required-where-the-ui-dereferences-them.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f855975dc8851a217dcea6a57de75b76f6a8a13571150c1f69a0476ffb317397
---

# Frontend ADR-0159: Detection results are required where the UI dereferences them

## Context

DetectionResult refines an all-optional generated schema.

## Decision

Require family and confidence, preserve the wire null union, and leave genuinely optional detection metadata optional.

## Consequences

Confidence rendering cannot receive undefined from a response the UI assumes has been detected.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/types/api.ts:32`, `src/types/api.ts:33`, `src/types/api.ts:34`

```text
// Hand-written: generated DetectionResult marks every field optional (family?,
// confidence?) — DetectionCell in pages/ModelDetail requires `confidence`
// non-undefined for confidenceBadge(), and the null union is part of the wire.
```
