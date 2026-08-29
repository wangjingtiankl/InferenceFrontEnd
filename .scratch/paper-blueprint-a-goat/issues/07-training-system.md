# 07 — Training system: Datasets / Training / TrainingDetail / Quantization

**What to build:** Researcher can manage datasets, launch training, follow its 10-state progression, and trigger quantization — all as dense blueprint rows with polling-transparent feedback.

**Blocked by:** 02 — Blueprint primitives library

**Status:** ready-for-agent

- [ ] `/datasets`, `/training`, `/training/:id`, `/quantization` render as blueprint grids with `PricingRow`/`NumberedRow` density and `queued → completed` via `stateBadge`
- [ ] Polling `5000ms` respects state-machine guards and shows live indicator without layout shift
- [ ] Empty and error states teach the interface and offer the next creation action
