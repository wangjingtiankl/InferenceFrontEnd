---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0470-operator-roster-and-non-operator-test-sessions.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c2d66f8b0b61e0a51a9896c89a608f4ad264eab52c752b3ef7820742ceb7cf49
---

# Frontend ADR-0470: Operator roster and non-operator test sessions

## Context

Operator-only routes need both a fail-closed roster and a way to test a signed-in non-operator.

## Decision

The demo user is the declared platform operator; other seeded users are tenants. Missing users and an empty roster deny access. Tests mint a non-operator session directly because demoCookie can never exercise the roster 403.

## Consequences

Operator checks fail closed and roster-denial paths remain testable.

See [archived source comments](archive/source-comments/0470-operator-roster-and-non-operator-test-sessions.md).
