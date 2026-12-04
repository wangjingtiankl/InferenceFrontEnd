---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0151-response-text-and-json-must-describe-one-body.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b6e10462534e5c535c91c0d7720162ea7503d11bcb4b3e957b661a450da3ee9d
---

# Frontend ADR-0151: Response text and json must describe one body

## Context

The shared stubResponse implementation mirrors the real single-read Response behavior used by error classification.

## Decision

Serialize the same wire body for text() and json(), because the production error parser reads text once and probes JSON from that text.

## Consequences

Tests cannot make the user-visible message differ from production by returning inconsistent text and object representations.

See [archived source comments](archive/source-comments/0151-response-text-and-json-must-describe-one-body.md).
