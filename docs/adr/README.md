---
doc-type: guide
status: living
owner: docs/adr/
last-verified: 2027-01-01
verified-against: af496573f9d3cecc31194b0b320451ce98830890
verified-worktree: true
watch-paths:
  - scripts/generate-adr-index.mjs
  - scripts/generate-consolidated-adrs.mjs
  - scripts/adr-consolidation-groups.mjs
  - scripts/rewrite-adr-references.mjs
trigger: adding, renaming, retiring, consolidating, or re-indexing ADRs
---

# Frontend architecture decision records

ADRs preserve non-obvious frontend decisions, constraints, and incident lessons. Backend ADRs remain in the sibling `InferenceAndTrain` repository and keep their own numbering.

ADR-0550 through ADR-0641 consolidate 549 comment-extracted records. [consolidation-map.json](consolidation-map.json) maps every old number and file to its replacement. Regenerating this group preserves independent decisions from ADR-0642 onward. The index and documentation checks cover both groups. Original bodies remain under `docs/adr/archive/pre-consolidation/` and source-comment appendices under `docs/adr/archive/source-comments/`.

The active index is generated from ADR filenames, titles, and status: [index.json](index.json). Do not hand-maintain it.

```bash
pnpm gen:adr-index
pnpm check:adr-index
pnpm gen:consolidated-adrs
pnpm check:consolidated-adrs
pnpm check:adr-references
pnpm check:adr-pre-consolidation
pnpm check:adr-source-comments
```

`pnpm check:docs` validates index completeness, duplicate numbers, dangling files, ADR status, required decision sections, and replacement links. The archival and consolidation scripts maintain SHA-256 manifests; the reference rewrite guard prevents active docs or first-party code from pointing at retired ADR numbers.
