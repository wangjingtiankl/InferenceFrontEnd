---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0534-reserved-pricing-has-one-owner-and-production-shaped-ladders-and-duration-economics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9175e5eb2c44e472213ad965062b395e7f37fe2108f90ddebe5e53445e344292
---

# Frontend ADR-0534: Reserved pricing has one owner and production-shaped ladders and duration economics

## Context

Menu, quote, purchase and renewal must price the same promise.

## Decision

One function prices rungs/duration so preview equals bill. Token and speech arms use powers-of-two round-up ladders; speech has no context and family selects arm. Duration multipliers decay while total grows approximately linearly. Base rate is mock-owned, handles last 30 minutes single-use, and renewal reads bought quote price.

## Consequences

Surfaces stay financially consistent without machine pricing.

See [archived source comments](archive/source-comments/0534-reserved-pricing-has-one-owner-and-production-shaped-ladders-and-duration-economics.md).
