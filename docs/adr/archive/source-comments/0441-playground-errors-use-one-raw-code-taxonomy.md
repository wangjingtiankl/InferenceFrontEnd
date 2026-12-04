---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0441-playground-errors-use-one-raw-code-taxonomy.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b9d02f56217f92a89f7a76ce2e5e9fed3320d3614940ada33d65e4efca1db64b
---

# Frontend ADR-0441: Playground errors use one raw-code taxonomy

## Context

useInferenceRunner classifies errors once and passes the result to OutputTerminal and StatusPills; tests cover quota and cold-start cases.

## Decision

Derive display category from raw error fields, never HTTP status alone or translated strings. QUOTA_EXCEEDED remains quota even on HTTP 429. Print the code once and pass the classified value through unchanged.

## Consequences

Display components cannot disagree about an error, and quota ceilings are not mislabeled as ordinary rate limiting.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/playground/OutputTerminal.tsx:96`

```text
/* Both arms branch on the runner's ONE classification (errKind,
              src/lib/error-taxonomy.ts) — no status/code-substring sniffing.
              QUOTA_EXCEEDED answers 429 as a balance refusal (frontend-contract
              §4.2), so it wears the quota label here too, never the token-
              rate-limit one (2026-11-15 mislabel). */
```

### `src/pages/playground/StatusPills.tsx:56`, `src/pages/playground/StatusPills.tsx:82`

```text
/* err carries the path's ONE code print (formatApiError semantics:
              `code: message` for ApiError, bare for gateway) — never prefix
              errCode here again. The arms below branch on the runner's ONE
              classification (errKind, src/lib/error-taxonomy.ts) — no rendered-
              string or status re-derivation here. */
/* api-gateway.QUOTA_EXCEEDED answers 429 as a balance refusal
                  (frontend-contract §4.2: top up or settle) — it wears the quota
                  label, never the token-rate-limit one (2026-11-15 mislabel). */
```

### `src/pages/playground/useInferenceRunner.test.tsx:4`, `src/pages/playground/useInferenceRunner.test.tsx:5`, `src/pages/playground/useInferenceRunner.test.tsx:6`, `src/pages/playground/useInferenceRunner.test.tsx:7`, `src/pages/playground/useInferenceRunner.test.tsx:8`, `src/pages/playground/useInferenceRunner.test.tsx:180`, `src/pages/playground/useInferenceRunner.test.tsx:181`, `src/pages/playground/useInferenceRunner.test.tsx:194`

```text
// accumulation. Also pins the ONE-classification contract (2026-11-15: the
// display components re-derived categories from rendered strings and statuses,
// which mislabeled the 429 QUOTA_EXCEEDED balance refusal as token throttling):
// errKind rides the return from src/lib/error-taxonomy.ts — quota stays quota
// even on a 429. gatewayFetch is mocked; readSSE/GatewayApiError stay real.
// api-gateway.QUOTA_EXCEEDED answers 429 (frontend-contract §4.2) — the
// old status-based pill derivation rendered it as TOKEN_RATE_LIMITED.
// the countdown arms for the 429 regardless of which kind it carries
```

### `src/pages/playground/useInferenceRunner.ts:40`, `src/pages/playground/useInferenceRunner.ts:41`, `src/pages/playground/useInferenceRunner.ts:42`, `src/pages/playground/useInferenceRunner.ts:308`, `src/pages/playground/useInferenceRunner.ts:309`, `src/pages/playground/useInferenceRunner.ts:310`, `src/pages/playground/useInferenceRunner.ts:311`, `src/pages/playground/useInferenceRunner.ts:312`, `src/pages/playground/useInferenceRunner.ts:313`, `src/pages/playground/useInferenceRunner.ts:314`

```text
// The ONE classification (src/lib/error-taxonomy.ts) rides the return so the
// display components branch on kind instead of re-deriving a category from
// rendered strings or the status code.
// ONE classification (src/lib/error-taxonomy.ts) — exact/prefix on
// code, never on rendered strings; message renders with formatApiError
// semantics (code: message for ApiError, bare message for gateway) —
// this is the error display's ONE code print; StatusPills renders err
// as-is and never prefixes errCode. The kind rides the return
// (errKind) so StatusPills/OutputTerminal branch on it instead of
// re-deriving a category from rendered strings or the status.
```
