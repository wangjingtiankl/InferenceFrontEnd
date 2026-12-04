---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0497-gateway-mock-text-demo-failures-cold-starts-and-anthropic-streams-preserve-exercisable-b.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7be5008cd72904f258623d1bc90e736c9ca69a3d3fea084054ad9f5baa3ecd89
---

# Frontend ADR-0497: Gateway mock text, demo failures, cold starts, and Anthropic streams preserve exercisable behavior

## Context

Deterministic streams and retry states must work without model infrastructure.

## Decision

Token splits preserve trailing spaces. /429 and /quota force limits; scaled_to_zero transitions and returns 503, other non-serving states 503, failed returns DEPLOYMENT_UNHEALTHY. Anthropic streams reuse OpenAI chat.chunk frames.

## Consequences

Retry/cold-start/stream UI is testable and matches the backend translation boundary.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `mock/handlers/gateway.ts:68`, `mock/handlers/gateway.ts:91`, `mock/handlers/gateway.ts:92`, `mock/handlers/gateway.ts:99`, `mock/handlers/gateway.ts:100`, `mock/handlers/gateway.ts:354`, `mock/handlers/gateway.ts:355`, `mock/handlers/gateway.ts:356`, `mock/handlers/gateway.ts:357`

```text
// Rough BPE-ish split: words keep their trailing space so joins reconstruct the text.
// Deterministic demo triggers: prompt containing /429 or /quota forces the
// rate-limit path so the UI's Retry-After countdown can be exercised on demand.
// Cold-start routing per §4.3/§6.1: scaled_to_zero → 503 + transition; other
// non-serving states → 503; failed → 503 DEPLOYMENT_UNHEALTHY.
// Stream leg: the backend forwards the runtime's OpenAI-compatible chunks
// verbatim (translateResponse only runs on the non-stream leg), so the mock
// emits the same chat.chunk frames as /v1/chat/completions — the Anthropic
// message_start/content_block_delta event names exist nowhere upstream.
```
