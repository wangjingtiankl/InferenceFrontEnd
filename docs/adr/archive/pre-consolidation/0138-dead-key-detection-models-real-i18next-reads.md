---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0138-dead-key-detection-models-real-i18next-reads.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 9c6f474508ef27bef6aeaed60582f12eeae970e14d6d36dd1fc4b67dafd8d950
---

# Frontend ADR-0138: Dead-key detection models real i18next reads

## Context

src/i18n/dead-keys.test.ts defines what it means for a locale key to be wired.

## Decision

Count literal paths, plural bases, dynamic template prefixes, and whole-object parent reads as wired, while stripping comments from the source corpus.

## Consequences

The guard finds genuinely unused copy without letting comments, plural suffixes, dynamic prefixes, or returnObjects reads create false positives.

See [archived source comments](archive/source-comments/0138-dead-key-detection-models-real-i18next-reads.md).
