# 01 — Transport adapter peels every envelope (private) + contract tests

**What to build:** The transport seam returns canonical domain shapes directly — callers receive `T`/`T[]` without knowing whether the backend sent `{ data }`, `{ success, data }`, `{ data: { data } }`, pagination wrappers, or a bare array. Existing callers still work because the old helper surface coexists (expand step).

**Blocked by:** None — can start immediately

**Status:** done

- [x] Adapter peels all 6+ envelope variants observed across Models/Deployments/Training/Datasets/Quantization/ApiKeys/Observability/GpuCatalog to the same canonical shape
- [x] Contract tests mock each envelope variant and assert canonical `T`/`T[]` result without mounting pages
- [x] Existing call sites that still import legacy unwrap helpers remain green — no breaking change in this ticket
- [x] Envelope term recorded concisely in project glossary for future reviews
