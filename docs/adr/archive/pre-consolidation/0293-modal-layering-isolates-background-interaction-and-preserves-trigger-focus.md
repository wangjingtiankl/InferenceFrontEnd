---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0293-modal-layering-isolates-background-interaction-and-preserves-trigger-focus.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 4e2948fa4124f858266ea4cc29c255291544b8d61a13e5ce835a5fc060577987
---

# Frontend ADR-0293: Modal layering isolates background interaction and preserves trigger focus

## Context

Dialog content must trap interaction without hiding the element that opened it from accessibility APIs.

## Decision

Put the overlay and focus trap in separate PORTAL layers, keep the main root aria-hidden, and make only the backdrop pointer-active so the trigger remains accessible.

## Consequences

Background content is inert to pointers but still available as the focus-return target.

See [archived source comments](archive/source-comments/0293-modal-layering-isolates-background-interaction-and-preserves-trigger-focus.md).
