---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0195-member-routes-carry-org-id-in-the-path.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 889fdfb7e6f4d9f3c2bc6acab654decf24fb73f6fbb2146aa998b8c9900da9fe
---

# Frontend ADR-0195: Member routes carry org id in the path

## Context

Framework org-member routes differ from ordinary product resources.

## Decision

Interpolate orgId into /orgs/:orgId paths because resolveOrg path middleware owns those parameters; do not pass the apiFetch orgId query option.

## Consequences

Member requests match the framework router instead of sending an ignored or duplicate org selector.

See [archived source comments](archive/source-comments/0195-member-routes-carry-org-id-in-the-path.md).
