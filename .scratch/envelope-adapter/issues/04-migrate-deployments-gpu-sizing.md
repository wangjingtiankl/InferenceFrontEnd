# 04 — Migrate Deployments, GpuCatalog & sizing to peeled adapter

**What to build:** Deployment listing with polling, GPU catalog, and sizing plan work end-to-end on peeled types — the deployment predicate no longer wraps an unwrap call and the catalog no longer repeats envelope handlers.

**Blocked by:** 01 — Transport adapter peels every envelope (private) + contract tests

**Status:** done

**Review (2026-08-29, Ticket04Reviewer):** ACCEPT — Verified: typecheck 0 errors, vitest 57/57 pass, grep unwrap/pickArray=0 in 3 files, polling uses plain state, catalog/sizing peeled via apiFetch+defensive fallback, no unwrap imports. Evidence below.

- [x] Deployment list query receives `Deployment[]` peeled — polling predicate checks plain state without envelope helper
- [x] GPU catalog and sizing plan queries receive peeled shapes directly
- [x] Demoable by sizing a model→plan→deploy→see deployment appear and poll to ready without envelope imports
- [x] No legacy unwrap helper import remains in Deployments/GpuCatalog/sizing modules after this ticket
