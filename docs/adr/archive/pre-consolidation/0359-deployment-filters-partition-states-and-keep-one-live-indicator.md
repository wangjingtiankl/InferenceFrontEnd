---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0359-deployment-filters-partition-states-and-keep-one-live-indicator.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 7feea662797e5efb4a5a3263461701f8c72dfcc75a71616d52a7de589aaac640
---

# Frontend ADR-0359: Deployment filters partition states and keep one live indicator

## Context

State groups must be mutually exclusive, and duplicate count/live regions create competing announcements.

## Decision

Assign every deployment to exactly one filter group and keep count plus live/idle status in the page header’s single ARIA live region.

## Consequences

Filter counts remain coherent and assistive technology receives one authoritative status announcement.

See [archived source comments](archive/source-comments/0359-deployment-filters-partition-states-and-keep-one-live-indicator.md).
