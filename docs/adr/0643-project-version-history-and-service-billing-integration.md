---
status: accepted
date: 2026-12-29
---

# Frontend ADR-0643: Strong-association version history and integrated service/billing surfaces

## Context

Round 1 shipped the six-entry navigation and an attributed project chain, but
the project version list showed training outputs in isolation, the dataset
step dead-ended at "cannot verify", the model library did not separate base
versions from training outputs beyond a badge, the service detail scattered
status, term, call example, keys, and debug entry points, and the billing
overview did not surface contract state next to the wallet.

## Decision

- **Version history binds by exact version id only.** `deriveVersionHistory`
  in `src/pages/projects/projectChain.ts` groups, per training job that
  produced an output version, the eval runs whose
  `candidateVersionId === outputVersionId` and the deployments whose
  `versionId === outputVersionId`. Rows are newest-first per job. Deployments
  whose version no project job produced stay in a separate direct-base list
  (`deriveDirectDeployments`). Latest-of-each stitching is forbidden: a
  mismatch never merges into a version row. Per-version fees come only from
  real wire fields — the job `quote.priceCents` and matched eval runs'
  `chargedCny` sums; absent values render as `—`.
- **"Datasets used" is reference evidence, not attribution.** The dataset
  list contract publishes no `projectId`, so datasets are surfaced from the
  datasets actually referenced by project training jobs (`datasetId`) and
  eval runs (`datasetId`), unioned with per-kind counts
  (`deriveDatasetRefs`). The UI labels this as usage records, explicitly not
  project attribution, and the data step is done when references exist and a
  guide to pick/create data otherwise.
- **Model versions separate by lineage.** The model detail versions card
  filters counts for base versions (`lineageType !== 'fine_tune'`) versus
  training outputs (`fine_tune`), links a training output to its source job
  (`sourceJobId`) when published, and offers base versions a train-from-here
  handoff (`/training?modelId=&versionId=`). Direct deployment per available
  version already existed and stays.
- **Service access is one panel.** `ServiceAccessPanel` on the deployment
  detail consolidates state, poll status, term lines (reserved duration /
  until for prepaid), the ready-state call example with copy, playground
  debug for the current service, API keys, observability inspect, owning
  project, a renew jump to the existing renew block, refresh, and release.
  The renew form itself stays in the details cell.
- **Billing overview leads with a real-contract summary.** `BillingSummary`
  shows available balance and grant from `fetchBalance` and order count plus
  the latest order from `fetchOrders`, with top-up (existing wallet focus
  flow) and contracts (`/contracts`) entries. Empty balance/grant/orders
  render `—`/empty copy, never invented figures. Tabs are relabeled
  balance & top-up / consumption without removing usage, invoices, or
  pricing surfaces.

## Consequences

Project version history is only as complete as the published ids: evals or
deployments without `candidateVersionId`/`versionId` matches stay outside
version rows (deployments still appear under direct-base). Dataset usage
cannot prove attribution; a backend read-model publishing dataset
`projectId` would replace the reference-based section. The models list page
does not classify models by lineage because versions are per-model queries;
classification lives at version level in model detail until a batch versions
endpoint exists. Training-page handling of `?projectId=`/`?versionId=`
prefill remains learning-owned.
