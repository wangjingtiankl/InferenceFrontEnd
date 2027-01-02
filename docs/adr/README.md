---
doc-type: guide
status: living
owner: docs/adr/
---

# Frontend architecture decision records

ADRs preserve non-obvious frontend decisions, constraints, and incident lessons. Backend ADRs remain in the sibling `InferenceAndTrain` repository and keep their own numbering.

The active layer contains 92 domain records (ADR-0550 through ADR-0641), consolidated from 549 earlier comment-extracted records. [consolidation-map.json](consolidation-map.json) maps retired numbers and filenames to their active record so `check:adr-references` can block stale citations. Pre-consolidation bodies and extracted source-comment appendices were removed from the working tree and remain in git history.

The active index is generated from ADR filenames, titles, and status: [index.json](index.json). Do not hand-maintain it.

```bash
pnpm gen:adr-index
pnpm check:adr-index
pnpm check:adr-references
```

`pnpm check:docs` validates index completeness, duplicate numbers, dangling files, ADR status, required decision sections, and replacement links.
