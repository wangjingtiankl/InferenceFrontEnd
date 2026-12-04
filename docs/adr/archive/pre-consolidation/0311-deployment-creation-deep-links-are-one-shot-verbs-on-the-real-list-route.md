---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0311-deployment-creation-deep-links-are-one-shot-verbs-on-the-real-list-route.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c0ed49a0bd77400ab92ca9bf0a19501373047052bf14dfaafc480481912924cd
---

# Frontend ADR-0311: Deployment creation deep links are one-shot verbs on the real list route

## Context

Landing and calculator calls to action enter the deployment list with query state. A previous /deployments/new link was captured by the detail route and fetched id new, producing a 404 despite green static checks.

## Decision

The target is the list route plus registered query parameters. new opens the wizard and is immediately removed with replace so refresh cannot retrigger it, while modelId and versionId remain as preselection values. Empty lists and changing same-route deep links open the wizard through render-time state adjustment, and the primary split button keeps expert mode secondary.

## Consequences

Every CTA must resolve without a detail path parameter, deep links must survive navigation without creating a false entity id, and tests must compare the full CTA target set rather than assume there is only one call site.

See [archived source comments](archive/source-comments/0311-deployment-creation-deep-links-are-one-shot-verbs-on-the-real-list-route.md).
