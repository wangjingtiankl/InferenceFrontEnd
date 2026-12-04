---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0428-adapter-versions-inherit-base-detection-facts-with-provenance.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: f682727a100c8daed322fa8eb26a31eafade6c979d9015d40d28aa5310d19283
---

# Frontend ADR-0428: Adapter versions inherit base detection facts with provenance

## Context

AdapterUploadCard and VersionsCard expose adapter lineage and model-detection metadata.

## Decision

Create adapters against a base version and copy its detection facts; label inherited facts beside the adapter instead of presenting them as independent adapter detection.

## Consequences

Parameter and architecture facts remain trustworthy, and adapter bytes never replace base-model evidence.

See [archived source comments](archive/source-comments/0428-adapter-versions-inherit-base-detection-facts-with-provenance.md).
