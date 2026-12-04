---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0014-nginx-runtime-template-substitution.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 76aa7872a712cb284a4a02e7a712d1bc6943512cdbc3638d2dd4faa0abb1337f
---

# Frontend ADR-0014: nginx runtime template substitution

## Context

The nginx image renders templates at container start and must preserve nginx variables.

## Decision

Pass only intended variables to envsubst and default CSP_CONNECT_SRC to empty so an unset placeholder cannot leak into CSP.

## Consequences

Runtime origin changes need environment changes, not rebuilds; missing defaults can emit an invalid literal source.

See [archived source comments](archive/source-comments/0014-nginx-runtime-template-substitution.md).
