---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0301-first-frame-list-counts-avoid-raw-token-flash-and-account-for-unknown-wire-states.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: b87a754d45aa33df35ad977b4a17b956de6ecca8bac998b1c9513a6a363eee5e
---

# Frontend ADR-0301: First-frame list counts avoid raw-token flash and account for unknown wire states

## Context

The first list response may lack counts and can introduce backend values ahead of the frontend config.

## Decision

Return only known display-ready states on the first frame, put unfamiliar states in an unknown bucket, and keep that fallback undefined when no rows exist.

## Consequences

The UI never displays internal state tokens or invents a zero-state placeholder before polling supplies authoritative counts.

See [archived source comments](archive/source-comments/0301-first-frame-list-counts-avoid-raw-token-flash-and-account-for-unknown-wire-states.md).
