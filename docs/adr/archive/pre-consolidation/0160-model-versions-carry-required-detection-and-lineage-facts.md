---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0160-model-versions-carry-required-detection-and-lineage-facts.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 8ba0525be7588505d5eb4e690db6e07f32ece2bac75735cd41f9c95bd6bdb808
---

# Frontend ADR-0160: Model versions carry required detection and lineage facts

## Context

ModelVersion refines generated optionality for detectionResult and lineageType.

## Decision

Require the detection and lineage fields used by the console while aliasing the provenance fields now present in the spec.

## Consequences

Version tables can render inherited detection and lineage without unchecked optional reads.

See [archived source comments](archive/source-comments/0160-model-versions-carry-required-detection-and-lineage-facts.md).
