---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0205-serverless-sizing-keeps-compatibility-without-machine-exposure.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c49bd8e9d44a3f95ea6346deccaeba10b053e093b5644e89755fd26e92bc1f07
---

# Frontend ADR-0205: Serverless sizing keeps compatibility without machine exposure

## Context

The sizing resource accepts the documented wrapper and legacy bare estimate while the deploy path is reserved-only.

## Decision

Dig only estimate or the whole declared estimate object, treat deploymentId pending as sold out, and expose no card or metered-create path.

## Consequences

Compatibility with older estimate responses does not reopen retired machine-facing sizing routes.

See [archived source comments](archive/source-comments/0205-serverless-sizing-keeps-compatibility-without-machine-exposure.md).
