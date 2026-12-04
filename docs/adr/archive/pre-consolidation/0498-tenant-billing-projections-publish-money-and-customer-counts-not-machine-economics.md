---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0498-tenant-billing-projections-publish-money-and-customer-counts-not-machine-economics.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: ed979d9b6c14a3d8fe9969f8ff3945c8fd9f671149cd9f2a2fe3641a2baa6ba6
---

# Frontend ADR-0498: Tenant billing projections publish money and customer counts, not machine economics

## Context

Billing retains internal metering facts but tenant responses expose charge and own activity.

## Decision

Inference/training usage publish CNY plus request/job counts; lines omit orgId, card type/count and card-seconds. Training estimates accept LoRA/QLoRA, name the job, and return one price/confidence without card-hours, cost or margin.

## Consequences

Tenants cannot derive card count/rate and the UI has one price.

See [archived source comments](archive/source-comments/0498-tenant-billing-projections-publish-money-and-customer-counts-not-machine-economics.md).
