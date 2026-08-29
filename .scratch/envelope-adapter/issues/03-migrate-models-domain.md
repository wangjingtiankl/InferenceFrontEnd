# 03 — Migrate Models domain to peeled adapter

**What to build:** Model listing, model detail, version listing, and the presigned upload→version creation flow work end-to-end on peeled types — the Models and ModelDetail surfaces no longer import envelope-peeling helpers and the version waterfall no longer leaks orchestration.

**Blocked by:** 01 — Transport adapter peels every envelope (private) + contract tests

**Status:** done

- [x] Models list and model versions queries receive `Model[]`/`ModelVersion[]` directly without string-keyed unwrap calls
- [x] Presigned upload ceremony still demoable (upload file → version created → list updates) with peeled result
- [x] Versions waterfall no longer hand-peels fallback shapes in the page layer
- [x] No legacy unwrap helper import remains in Models-related modules after this ticket
