---
doc-type: guide
status: living
owner: docs/adr/
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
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

The active layer now contains 92 domain records (ADR-0550 through ADR-0641). They consolidate 549 comment-extracted records without losing lineage: [consolidation-map.json](consolidation-map.json) maps every old number and file to its replacement. Full pre-consolidation bodies remain under `docs/adr/archive/pre-consolidation/`; source-comment appendices remain under `docs/adr/archive/source-comments/`.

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
