---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0496-gateway-authentication-scope-refusal-and-error-envelopes-are-distinct.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b96d8438716d5d52d64f566331c3f781db7d38547506256b91c821ada1ad86fd
---

# Frontend ADR-0496: Gateway authentication, scope refusal, and error envelopes are distinct

## Context

Gateway uses Bearer keys, not console cookies.

## Decision

Gateway routes bypass console-session middleware but still require Bearer authorization in the handler. Only **, inference:*, or inference:read admits; empty scopes deny. Auth failure uses SaasKit api-keys envelope; scope failure uses Appendix-C permission_error/auth.FORBIDDEN. Usage feeds Billing rollups.

## Consequences

The UI distinguishes auth from authz and cookies are not gateway credentials.

See [archived source comments](archive/source-comments/0496-gateway-authentication-scope-refusal-and-error-envelopes-are-distinct.md).
