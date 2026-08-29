# 06 — Contract: delete old public envelope surface

**What to build:** The single transport seam is enforced — future envelope variance is a one-file fix or it fails проверка. Legacy public peeling surface no longer exists for callers to depend on.

**Blocked by:** 02 — Migrate auth & org hydration to peeled adapter, 03 — Migrate Models domain to peeled adapter, 04 — Migrate Deployments, GpuCatalog & sizing to peeled adapter, 05 — Migrate remaining pages batch to peeled adapter

**Status:** done

- [x] Legacy public envelope helpers removed from public export (only pure view helpers like date/id formatting remain)
- [x] Hand-rolled fallback branches deleted from stores and lib — no caller can reach past the interface
- [x] Typecheck and contract tests pass with only the transport adapter owning peeling
- [x] No caller imports the old envelope surface — verified by project-wide search
