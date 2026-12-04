---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0013-prepare-hook-installation-is-a-docker-no-op.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 0c973f3312bd5065f460b0eec48a9058091e55c149dc19587357a57d21ced1c1
---

# Frontend ADR-0013: Prepare hook installation is a Docker no-op

## Context

pnpm runs prepare during install, but Docker has no .git context and the Alpine builder has no git binary.

## Decision

Keep scripts/install-hooks.mjs present and exit successfully when git or a checkout is unavailable.

## Consequences

Docker installs do not fail for an unavailable hook mechanism; normal clones still configure .githooks.

See [archived source comments](archive/source-comments/0013-prepare-hook-installation-is-a-docker-no-op.md).
