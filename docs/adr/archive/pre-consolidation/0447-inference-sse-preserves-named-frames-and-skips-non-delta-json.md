---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0447-inference-sse-preserves-named-frames-and-skips-non-delta-json.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 99caff00df6af499d23229b8983989b22cae5df334c05af990fedb219aa17a95
---

# Frontend ADR-0447: Inference SSE preserves named frames and skips non-delta JSON

## Context

useInferenceRunner parses server-sent event chunks from the inference endpoint.

## Decision

Retain the event: line for named SSE frames, leave anonymous frames bare, and skip valid JSON frames that contain no delta rather than appending their raw contents to the answer.

## Consequences

Named event routing survives parsing and heartbeat/metadata frames do not corrupt generated text.

See [archived source comments](archive/source-comments/0447-inference-sse-preserves-named-frames-and-skips-non-delta-json.md).
