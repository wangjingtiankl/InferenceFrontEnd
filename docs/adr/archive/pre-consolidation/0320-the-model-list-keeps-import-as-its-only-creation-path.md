---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0320-the-model-list-keeps-import-as-its-only-creation-path.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: c1ae8d1c4eb222e9fa74aeb4e0f25bf8b646520e6d0a84ed81cd198791ccd075
---

# Frontend ADR-0320: The model list keeps import as its only creation path

## Context

Models is the canonical creation and selection surface after ADR-0045 removed direct weight upload. Empty lists need an obvious import entry, and dense identifiers must remain usable on narrow screens.

## Decision

The collapsible import panel is the only create path and opens through render-time state adjustment when the list is empty. Mobile layouts hide the identifier column because the detail page provides the full copyable id, preserving space for model meaning.

## Consequences

No upload affordance may return, an empty state must not hide the primary action, and mobile density must not make identifiers consume half the viewport or lose access to the canonical id.

See [archived source comments](archive/source-comments/0320-the-model-list-keeps-import-as-its-only-creation-path.md).
