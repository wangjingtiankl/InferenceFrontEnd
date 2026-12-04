---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0351-startup-waits-report-measured-windows-without-invented-etas.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9db061a5ba8ab695787185a599dd95bebeadff9baa7fe9d9fefac1a09c8e902a
---

# Frontend ADR-0351: Startup waits report measured windows without invented ETAs

## Context

Startup class describes the first load’s delivery path, while the estimate is a measured provider-band window. A quote has no anchor instant.

## Decision

Use P90 only at the supported sample floor, otherwise show the observed interval, and show no samples when null; never invent a ready time, console constant or mixed-card figure.

## Consequences

Customers see evidence-backed startup expectations without a false deadline or unsupported precision.

See [archived source comments](archive/source-comments/0351-startup-waits-report-measured-windows-without-invented-etas.md).
