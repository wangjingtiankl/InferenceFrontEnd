---
status: accepted
date: 2026-12-04
consolidates:
  - "0307"
  - "0308"
  - "0309"
  - "0310"
  - "0311"
  - "0312"
---

# Frontend ADR-0601: Settlement, dashboard, datasets, deployment detail, docs, and eval

## Context

This domain record consolidates ADR-0307 through ADR-0312. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.

## Decision

- **ADR-0307 — Contract settlement keeps operator authority and tenant polling distinct.** Checkout success or cancellation only nudges the existing polling flow. Invoice requests use the contract recorded invoicing details and send only the order id. Non-terminal orders and their balance projections poll because operator actions can change them outside the session; balances also refocus independently, and one prefix invalidation refreshes balance plus entries. Money-flow return targets use the shared safe allowlist, while a missing legacy credit kind retains the old topup label.
- **ADR-0308 — Dashboard cards preserve cache freshness without fabricating metrics.** Available versions are read per listed model through the shared detail cache with a bounded list. Evaluation cards keep polling after the Eval page unmounts, training capacity uses the same backend limits source as launch, committed-org wallet totals are reconstructed from balance entries, and announcements use a non-org key shared with Landing with a long stale time and no polling. Missing metrics remain absent and the Layout health probe is not duplicated.
- **ADR-0309 — Datasets use content-addressed blobs and irreversible soft deletion.** Project attribution is omitted when unattributed rather than sent as an empty string. Blobs are sha256-addressed and the manifest records the storage key blobs/{sha256}, not an external s3 URI. Empty lists open the create panel during render-derived state adjustment, and deletion is a soft delete that preserves existing job data while removing the dataset from lists and new pickers.
- **ADR-0310 — Reserved deployment detail preserves lifecycle and money semantics.** All hooks run before the org guard can block rendering. Only a detail 404 opens the durable failure fallback; auth and server failures keep their own meaning. Renewal is compare-and-swap on the observed reservedUntil and a no-measurement refusal is a non-retryable verdict while the endpoint keeps serving. Release is terminal and tier 3, with reversal copy determined by the row state rather than a console-computed amount. Promise and price views omit machines, and endpoint URLs allow only http(s).
- **ADR-0311 — Deployment creation deep links are one-shot verbs on the real list route.** The target is the list route plus registered query parameters. new opens the wizard and is immediately removed with replace so refresh cannot retrigger it, while modelId and versionId remain as preselection values. Empty lists and changing same-route deep links open the wizard through render-time state adjustment, and the primary split button keeps expert mode secondary.
- **ADR-0312 — Public developer docs are locale-correct and defensively rendered.** The page must render before login, normalize public language links, tolerate missing or thin schema fields without inventing content, and retain a failure state plus raw-spec download when the asset is unavailable. Console-return links are removed because they dead-end anonymous readers.

## Consequences

- **ADR-0307:** Tenants must not be given admin-only controls or asked to re-key authoritative invoice data. Polling and invalidation must tolerate independently changing wallet and order state, and older backends without credit-kind discrimination must not have grants or contract receipts mislabeled as topups. See [archived source comments](archive/source-comments/0307-contract-settlement-keeps-operator-authority-and-tenant-polling-distinct.md).
- **ADR-0308:** Dashboard badges must not freeze at stale states, quota and wallet numbers must retain their authoritative sources, announcement cache identity must survive page changes, and absent metrics or health data must not be replaced with invented values or duplicate probes. See [archived source comments](archive/source-comments/0308-dashboard-cards-preserve-cache-freshness-without-fabricating-metrics.md).
- **ADR-0309:** Training and eval must be able to resolve the manifest key directly, create payloads must not invent attribution, and because there is no restore route the delete action requires typed confirmation and honest copy about continued job access. See [archived source comments](archive/source-comments/0309-datasets-use-content-addressed-blobs-and-irreversible-soft-deletion.md).
- **ADR-0310:** Stale renewal views must refetch on 409 instead of double-extending, failed rows must not offer release, no undo may be implied, durable failure explanations must survive row deletion, unsafe URL schemes must degrade to inert text, and lifecycle and polling-status displays must remain distinct. See [archived source comments](archive/source-comments/0310-reserved-deployment-detail-preserves-lifecycle-and-money-semantics.md).
- **ADR-0311:** Every CTA must resolve without a detail path parameter, deep links must survive navigation without creating a false entity id, and tests must compare the full CTA target set rather than assume there is only one call site. See [archived source comments](archive/source-comments/0311-deployment-creation-deep-links-are-one-shot-verbs-on-the-real-list-route.md).
- **ADR-0312:** Anonymous and English readers must receive a complete public experience, schema optionality cannot become undefined UI, missing assets must be diagnosable, and tests must distinguish real rendered spec copy from paths merely present in code-sample literals. See [archived source comments](archive/source-comments/0312-public-developer-docs-are-locale-correct-and-defensively-rendered.md).

## Sources

- [ADR-0307 — Contract settlement keeps operator authority and tenant polling distinct](archive/pre-consolidation/0307-contract-settlement-keeps-operator-authority-and-tenant-polling-distinct.md)
- [ADR-0308 — Dashboard cards preserve cache freshness without fabricating metrics](archive/pre-consolidation/0308-dashboard-cards-preserve-cache-freshness-without-fabricating-metrics.md)
- [ADR-0309 — Datasets use content-addressed blobs and irreversible soft deletion](archive/pre-consolidation/0309-datasets-use-content-addressed-blobs-and-irreversible-soft-deletion.md)
- [ADR-0310 — Reserved deployment detail preserves lifecycle and money semantics](archive/pre-consolidation/0310-reserved-deployment-detail-preserves-lifecycle-and-money-semantics.md)
- [ADR-0311 — Deployment creation deep links are one-shot verbs on the real list route](archive/pre-consolidation/0311-deployment-creation-deep-links-are-one-shot-verbs-on-the-real-list-route.md)
- [ADR-0312 — Public developer docs are locale-correct and defensively rendered](archive/pre-consolidation/0312-public-developer-docs-are-locale-correct-and-defensively-rendered.md)
