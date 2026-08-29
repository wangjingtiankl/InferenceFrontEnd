# 05 — Core lifecycle: Models + ModelDetail

**What to build:** Engineer can list models, open a model, and complete the presigned 3-step upload with detection visible — all inside blueprint cells.

**Blocked by:** 02 — Blueprint primitives library

**Status:** ready-for-agent

- [ ] `/models` renders as edge-to-edge table/grid with `shortId`/`CopyableId` mono and org-scoped `?orgId` preserved
- [ ] `/models/:id` shows presigned flow progress and `validating → available` detection via `stateBadge` in a terminal cell
- [ ] Empty/error states render as dashed `border-line-strong` cells with retry, not spinners
