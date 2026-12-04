---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0309-datasets-use-content-addressed-blobs-and-irreversible-soft-deletion.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 59897aa7788550433c416aad0f8fd563c1e633482b989d1dac28574d56958711
---

# Frontend ADR-0309: Datasets use content-addressed blobs and irreversible soft deletion

## Context

Dataset creation follows the model upload blob contract, optionally attributes consumption to a client project, and leads with the list while offering creation on demand. Existing jobs may still depend on a dataset after it leaves active selection.

## Decision

Project attribution is omitted when unattributed rather than sent as an empty string. Blobs are sha256-addressed and the manifest records the storage key blobs/{sha256}, not an external s3 URI. Empty lists open the create panel during render-derived state adjustment, and deletion is a soft delete that preserves existing job data while removing the dataset from lists and new pickers.

## Consequences

Training and eval must be able to resolve the manifest key directly, create payloads must not invent attribution, and because there is no restore route the delete action requires typed confirmation and honest copy about continued job access.

See [archived source comments](archive/source-comments/0309-datasets-use-content-addressed-blobs-and-irreversible-soft-deletion.md).
