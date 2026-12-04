---
status: accepted
date: 2026-12-04
consolidates:
  - "0541"
  - "0542"
  - "0543"
  - "0544"
  - "0545"
  - "0546"
---

# Frontend ADR-0640: Cold-start reads, org isolation, mock planning, deployment projection, and detection

## Context

This domain record consolidates ADR-0541 through ADR-0546. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0541 — Cold-start estimates duplicate state gates deliberately and recompute ready time at read.** Local warming list mirrors backend. Estimate is non-null only in creating/provisioning/loading/cold_starting and only measured window crosses. estimatedReadyAt is updatedAt+p90 at read; below-floor has no percentile/ETA.
- **ADR-0542 — Organization guards enforce session, shape, membership, and resource isolation in order.** Session first: anonymous 401 before shape/membership. Query orgId wins; missing/malformed is 400; UUID hex shape precedes membership (version/variant bits deliberately ignored). Unknown/foreign membership is 403; another org resource is 404. Path guard defers anonymous to route auth, validates shape before membership, and distinguishes caller 403 from target 404.
- **ADR-0543 — Cross-org not-found and active-project attribution share one contract.** Cross-org uses missing-row 404. Active project is 404 for missing/foreign, 409 archived, otherwise returned for stamping; null means response already written.
- **ADR-0544 — Mock planning and serverless estimation expose only the facts their routes consume.** planFromDetection returns only type/count; detailed plan belongs to backend. serverlessEstimate uses parameterCount in billions and token-cost unit for TPS, tier, price, status, warnings.
- **ADR-0545 — Tenant deployment projection publishes the promise, never fulfillment hardware.** Projection omits card type/count, topology, runtime and idle timeout while publishing declaredSpec/reservedDuration. Pre-contract rows keep both null for legacy badge rather than invented terms.
- **ADR-0546 — Fallback detection budgets FP16 weights plus activation headroom.** Use 2240 MiB per billion parameters for the fallback FP16-weight and activation budget; planFromDetection adds further planning headroom.

## Consequences

- **ADR-0541:** Live wake shows future ETA and duplicate state knowledge is explicit. See [archived source comments](archive/source-comments/0541-cold-start-estimates-duplicate-state-gates-deliberately-and-recompute-ready-time-at-read.md).
- **ADR-0542:** Dispatch cannot bypass auth, ordering is stable, and identifiers do not leak existence. See [archived source comments](archive/source-comments/0542-organization-guards-enforce-session-shape-membership-and-resource-isolation-in-order.md).
- **ADR-0543:** Attribution cannot cross orgs or target archived projects. See [archived source comments](archive/source-comments/0543-cross-org-not-found-and-active-project-attribution-share-one-contract.md).
- **ADR-0544:** No unused plan surface is invented and estimate matches sizing resource. See [archived source comments](archive/source-comments/0544-mock-planning-and-serverless-estimation-expose-only-the-facts-their-routes-consume.md).
- **ADR-0545:** Historical rows remain representable and machines stay hidden. See [archived source comments](archive/source-comments/0545-tenant-deployment-projection-publishes-the-promise-never-fulfillment-hardware.md).
- **ADR-0546:** Mock planning remains deterministic and plausible without presenting the estimate as a backend measurement. See [archived source comments](archive/source-comments/0546-fallback-detection-budgets-fp16-weights-plus-activation-headroom.md).

## Sources

- [ADR-0541 — Cold-start estimates duplicate state gates deliberately and recompute ready time at read](archive/pre-consolidation/0541-cold-start-estimates-duplicate-state-gates-deliberately-and-recompute-ready-time-at-read.md)
- [ADR-0542 — Organization guards enforce session, shape, membership, and resource isolation in order](archive/pre-consolidation/0542-organization-guards-enforce-session-shape-membership-and-resource-isolation-in-order.md)
- [ADR-0543 — Cross-org not-found and active-project attribution share one contract](archive/pre-consolidation/0543-cross-org-not-found-and-active-project-attribution-share-one-contract.md)
- [ADR-0544 — Mock planning and serverless estimation expose only the facts their routes consume](archive/pre-consolidation/0544-mock-planning-and-serverless-estimation-expose-only-the-facts-their-routes-consume.md)
- [ADR-0545 — Tenant deployment projection publishes the promise, never fulfillment hardware](archive/pre-consolidation/0545-tenant-deployment-projection-publishes-the-promise-never-fulfillment-hardware.md)
- [ADR-0546 — Fallback detection budgets FP16 weights plus activation headroom](archive/pre-consolidation/0546-fallback-detection-budgets-fp16-weights-plus-activation-headroom.md)
