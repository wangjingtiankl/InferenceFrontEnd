---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0118-gateway-caller-retry-policy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ef99dcd6de24d0f96b729a68cb9783e14ac91d051300d4770fe3e387de6f09f1
---

# Frontend ADR-0118: Gateway caller retry policy

## Context

Gateway inference can return or throw typed 503 cold-start and 429 rate-limit responses in either wire dialect.

## Decision

Keep gatewayFetch retry-free, normalize all dialects through the shared classifier, hold cold starts with an abortable timer, retry exactly once, and surface the retried response or error unchanged while arming rate-limit countdowns from the one parsed Retry-After value.

## Consequences

Cold starts cannot loop indefinitely, SaasKit and gateway errors behave identically, aborts clean up timers and listeners, and callers receive typed errors without duplicate policy logic.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/lib/request-policy.test.ts:1`, `src/lib/request-policy.test.ts:2`, `src/lib/request-policy.test.ts:3`, `src/lib/request-policy.test.ts:4`, `src/lib/request-policy.test.ts:5`, `src/lib/request-policy.test.ts:6`, `src/lib/request-policy.test.ts:7`, `src/lib/request-policy.test.ts:8`, `src/lib/request-policy.test.ts:9`, `src/lib/request-policy.test.ts:10`, `src/lib/request-policy.test.ts:18`, `src/lib/request-policy.test.ts:19`, `src/lib/request-policy.test.ts:20`, `src/lib/request-policy.test.ts:21`

```text
// requestWithPolicy error normalization — one wire-error table (api.ts's
// classifyErrorBody) surfaced through the caller-layer policy: unrecognized and
// malformed JSON keep their raw body as the message (finding: the body was
// consumed by res.json() before the text fallback), SaasKit {error:{code}}
// envelopes classify as ApiError and gateway {error:{type,code}} as
// GatewayApiError on BOTH the real gatewayFetch transport and the
// returned-response path, and a typed 503 in either dialect takes the
// cold-start hold → single retry. Plain-object Response doubles serve the true
// body from text() — real Response bodies are single-use (see
// report.test.ts's mockErrorFetch idiom).
// reportError's 5xx beacon posts through the same mocked fetch the transport
// uses and would consume queued responses — the report subsystem is covered by
// report.test.ts; here it is stubbed so the fetch mock sees exactly the
// transport calls.
```

### `src/lib/request-policy.ts:1`, `src/lib/request-policy.ts:2`, `src/lib/request-policy.ts:3`, `src/lib/request-policy.ts:4`, `src/lib/request-policy.ts:5`, `src/lib/request-policy.ts:6`, `src/lib/request-policy.ts:7`, `src/lib/request-policy.ts:8`, `src/lib/request-policy.ts:9`, `src/lib/request-policy.ts:10`, `src/lib/request-policy.ts:26`, `src/lib/request-policy.ts:27`, `src/lib/request-policy.ts:28`, `src/lib/request-policy.ts:29`, `src/lib/request-policy.ts:34`, `src/lib/request-policy.ts:35`, `src/lib/request-policy.ts:36`, `src/lib/request-policy.ts:37`, `src/lib/request-policy.ts:38`, `src/lib/request-policy.ts:39`, `src/lib/request-policy.ts:59`, `src/lib/request-policy.ts:60`, `src/lib/request-policy.ts:61`, `src/lib/request-policy.ts:62`, `src/lib/request-policy.ts:82`, `src/lib/request-policy.ts:83`, `src/lib/request-policy.ts:84`, `src/lib/request-policy.ts:85`, `src/lib/request-policy.ts:101`, `src/lib/request-policy.ts:113`, `src/lib/request-policy.ts:116`, `src/lib/request-policy.ts:117`

```text
// Caller-layer request policy for gateway inference — frontend-contract §4.3
// ("503 cold_start + 429 handled by caller"). gatewayFetch stays retry-free;
// behind one call this module owns:
//   · 503 cold start — hold with a countdown, then exactly ONE abortable retry
//   · 429 rate limit  — arm the retry countdown with the parsed Retry-After
//   · non-OK response — normalize every wire dialect (gateway {error:{type,code}},
//     SaasKit {error:{code}} and flat {code,message}, unrecognized JSON, raw
//     text) into ApiError / GatewayApiError via api.ts's shared classifier —
//     no envelope probing here or in pages.
// Retry-After is parsed exactly once per response: api.ts `parseRetryAfter`.
// A thrown typed 503 — either wire dialect — is the cold-start signal (§4.3):
// hold, then retry once. Class-based matching alone would drop the SaasKit
// {error:{code}} dialect (classified ApiError) out of the hold, so this keys on
// the status across both error classes.
// Abortable hold — settles after `ms`, or promptly with AbortError once the
// signal fires (even if it fired before the hold began). Both exits clear the
// timeout and drop the listener, so an aborted run never leaves a dangling
// timer or listener behind. Executor form: two settlement sources plus
// bidirectional cleanup, and the repo's lib (ES2022) predates
// Promise.withResolvers typing.
// The ONE 503 hold→retry: arm the countdown UI, hold for the wire's
// Retry-After (defaulting to DEFAULT_HOLD_SECONDS), retry exactly once. The
// retried attempt's outcome surfaces as-is — a second 503 becomes a typed
// error instead of holding again.
// One attempt with cold-start awareness: a 503 — thrown typed in either wire
// dialect (gatewayFetch classifies non-OK through api.ts's shared classifier)
// or returned by a plain doFetch — takes the single hold→retry above; anything
// else surfaces untouched.
/**
 * Inference request behind the caller-layer policy: cold-start hold + single
 * retry on 503, Retry-After countdown arming on 429, and typed errors
 * (ApiError / GatewayApiError) for every non-OK outcome — classified by the
 * transport or normalized here for returned responses.
 */
// always throws the typed error
// 429 countdown arming — with the same parsed Retry-After the typed error
// carries (header via parseRetryAfter, or the gateway envelope's retry_after).
```
