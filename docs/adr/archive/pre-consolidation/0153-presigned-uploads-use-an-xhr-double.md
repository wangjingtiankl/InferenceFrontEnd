---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0153-presigned-uploads-use-an-xhr-double.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: cfa0528a57cdfc4d0c5361807404de13752dfde9258ea4f4ed0c2fd981e08d14
---

# Frontend ADR-0153: Presigned uploads use an XHR double

## Context

FakeXHR stands in for the jsdom upload path.

## Decision

Provide a minimal XHR implementation for presigned PUT progress and expose instances for request assertions.

## Consequences

Upload behavior can be tested without pretending jsdom has a real network upload transport.

See [archived source comments](archive/source-comments/0153-presigned-uploads-use-an-xhr-double.md).
