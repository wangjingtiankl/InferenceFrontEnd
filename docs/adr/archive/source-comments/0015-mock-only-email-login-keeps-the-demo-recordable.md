---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0015-mock-only-email-login-keeps-the-demo-recordable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4f8b03e696e96656645f75556a1705213651ef3b4ea262cccec3c9506763d02b
---

# Frontend ADR-0015: Mock-only email login keeps the demo recordable

## Context

The console uses phone OTP, while the recording needs a deterministic authenticated session without typing a code.

## Decision

Show /login, then call the mock-only POST /auth/login route with the seeded account before continuing.

## Consequences

The route is not a production console auth surface and may be disabled on the real backend; keep it mock-scoped.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `demo/scripts/record.mjs:15`, `demo/scripts/record.mjs:16`, `demo/scripts/record.mjs:17`, `demo/scripts/record.mjs:18`, `demo/scripts/record.mjs:19`, `demo/scripts/record.mjs:230`, `demo/scripts/record.mjs:231`

```text
// Login note: the console's only sign-in surface is phone OTP (the
// email/password forms were removed on 2026-10-22), and the seeded demo
// account does answer it — but the recording does not type a code. It shows
// /login, then authenticates test@example.com via the mock's still-live
// POST /auth/login route from inside the page, and continues in the console.
// Seed demo session via the mock's live email login route (no longer a
// console UI surface), then continue.
```
