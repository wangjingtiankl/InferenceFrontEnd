---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0015-mock-only-email-login-keeps-the-demo-recordable.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 3254e26526aca7c115eae4e77e00c2e300bc3dbd9cfe5245872e3ffff7951758
---

# Frontend ADR-0015: Mock-only email login keeps the demo recordable

## Context

The console uses phone OTP, while the recording needs a deterministic authenticated session without typing a code.

## Decision

Show /login, then call the mock-only POST /auth/login route with the seeded account before continuing.

## Consequences

The route is not a production console auth surface and may be disabled on the real backend; keep it mock-scoped.

See [archived source comments](archive/source-comments/0015-mock-only-email-login-keeps-the-demo-recordable.md).
