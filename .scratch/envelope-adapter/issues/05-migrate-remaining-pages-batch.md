# 05 — Migrate remaining pages batch to peeled adapter

**What to build:** The last domains — Training, Datasets, Quantization, Billing, and Observability — work end-to-end on peeled types, completing coverage so no page reaches past the transport seam for envelope knowledge.

**Blocked by:** 01 — Transport adapter peels every envelope (private) + contract tests

**Status:** done

- [x] Training jobs, datasets, and quantization version queries receive peeled arrays/objects directly
- [x] Billing rollups and observability usage queries receive peeled payloads — no per-page peeling helpers
- [x] Demoable by visiting each remaining page and seeing lists/charts render from peeled data after this batch
- [x] No page-layer import of legacy envelope helpers remains outside pure view helpers after this ticket
