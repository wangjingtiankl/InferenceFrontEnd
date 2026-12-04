---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0447-inference-sse-preserves-named-frames-and-skips-non-delta-json.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f1acee7a59116d0a71c389ddacbaefbf66612f9ceb6832f0e5f6816d82aed30c
---

# Frontend ADR-0447: Inference SSE preserves named frames and skips non-delta JSON

## Context

useInferenceRunner parses server-sent event chunks from the inference endpoint.

## Decision

Retain the event: line for named SSE frames, leave anonymous frames bare, and skip valid JSON frames that contain no delta rather than appending their raw contents to the answer.

## Consequences

Named event routing survives parsing and heartbeat/metadata frames do not corrupt generated text.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/useInferenceRunner.ts:362`, `src/pages/playground/useInferenceRunner.ts:363`, `src/pages/playground/useInferenceRunner.ts:364`, `src/pages/playground/useInferenceRunner.ts:392`, `src/pages/playground/useInferenceRunner.ts:393`

```text
// named frames keep their `event:` line so the events panel shows the
// wire event type (Anthropic content_block_delta etc.); anonymous
// frames stay bare payloads
// 合法 JSON 但无 delta 的帧（role 预告 / finish_reason / usage）直接跳过，
// 不能把原始帧倒进回答面板 —— 那是每个流式回答开头都会显示的一坨 JSON。
```
