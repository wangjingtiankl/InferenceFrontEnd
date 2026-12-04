---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0359-deployment-filters-partition-states-and-keep-one-live-indicator.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c87bcb3bea9b4a4b69c8b2c20085d0db16ead0f924702d9a07247f29412aa7ab
---

# Frontend ADR-0359: Deployment filters partition states and keep one live indicator

## Context

State groups must be mutually exclusive, and duplicate count/live regions create competing announcements.

## Decision

Assign every deployment to exactly one filter group and keep count plus live/idle status in the page header’s single ARIA live region.

## Consequences

Filter counts remain coherent and assistive technology receives one authoritative status announcement.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/pages/deployments/DeploymentList.tsx:23`, `src/pages/deployments/DeploymentList.tsx:45`

```text
// 状态分组筛选 — 每个部署恰好落入一组（partition）：可调用=ready/idle，进行中=pollable，休眠=scaled_to_zero
/* section header — title only; count + live/idle pill + aria-live live in the page header (single indicator/region) */
```
