---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0351-startup-waits-report-measured-windows-without-invented-etas.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 333e587348418d7dbd74fad2c826f1f890418855ba12a2a9ffd629488783102b
---

# Frontend ADR-0351: Startup waits report measured windows without invented ETAs

## Context

Startup class describes the first load’s delivery path, while the estimate is a measured provider-band window. A quote has no anchor instant.

## Decision

Use P90 only at the supported sample floor, otherwise show the observed interval, and show no samples when null; never invent a ready time, console constant or mixed-card figure.

## Consequences

Customers see evidence-backed startup expectations without a false deadline or unsupported precision.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/StepReservedDeclaration.test.tsx:267`

```text
// Below the sample floor: the observed interval, no percentile, no ETA.
```

### `src/pages/deployments/StepReservedDeclaration.tsx:86`, `src/pages/deployments/StepReservedDeclaration.tsx:87`, `src/pages/deployments/StepReservedDeclaration.tsx:88`, `src/pages/deployments/StepReservedDeclaration.tsx:208`

```text
// ADR-0082 decisions 7/8 — the first load's delivery class and its measured
// band window. The quote has no anchor instant, so neither branch carries a
// ready time.
/* ADR-0082 decisions 7/8 — what the FIRST load will cost, before the
          buyer commits. `hot` promises only that the load does not cross the
          hub (not a shorter init); the estimate is the version band's measured
          window. A quote has no anchor instant, so neither shape invents a
          ready time, and `null` means the band has no samples — never a
          console constant or the mixed-card figure. */
```
