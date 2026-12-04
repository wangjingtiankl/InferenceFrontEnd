---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0207-authentication-closure-replaces-auth-forms-without-opening-registration.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a2a1f3174ad7ab8666fba2e1ccf2339fc37a7a439e7eb18a6fe29fbf1daf66ee
---

# Frontend ADR-0207: Authentication closure replaces auth forms without opening registration

## Context

Login and registration can be closed independently while sharing the split auth shell.

## Decision

A closed surface renders only a maintenance card and home link; registration-only closure also offers login. Stack the logo and title in the narrow card.

## Consequences

No closed screen can submit to /auth/*, and the longer localized title remains readable.

See [archived source comments](archive/source-comments/0207-authentication-closure-replaces-auth-forms-without-opening-registration.md).
