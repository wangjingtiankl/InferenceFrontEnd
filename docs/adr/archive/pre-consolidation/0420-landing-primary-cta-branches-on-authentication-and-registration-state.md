---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0420-landing-primary-cta-branches-on-authentication-and-registration-state.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ebbdf5dd33ce3be0be4a4404f03591dfb187566de7454c60ac10372ff317b00f
---

# Frontend ADR-0420: Landing primary CTA branches on authentication and registration state

## Context

usePrimaryCta centralizes the label, destination, click handler, and closed state used by landing sections.

## Decision

Signed-in users are sent to create a deployment; signed-out users are sent to registration. Disable the signed-out action when authentication or registration is closed while retaining the correct label.

## Consequences

All landing CTAs route consistently and do not offer an unavailable signup flow.

See [archived source comments](archive/source-comments/0420-landing-primary-cta-branches-on-authentication-and-registration-state.md).
