# 06 — Deploy + Playground

**What to build:** Engineer can provision a deployment through its 9-state machine and stream tokens from the gateway, with cold-start and rate-limit feedback legible inside the terminal.

**Blocked by:** 02 — Blueprint primitives library

**Status:** ready-for-agent

- [ ] `/deployments` and `/deployments/:id` show `creating → provisioning → loading → ready` (plus idle branch) as numbered cells with polling `3000ms` indicator
- [ ] `/playground` streams via `gatewayFetch`/`readSSE` in a terminal cell with `503 cold_start` and `429 Retry-After` as announcement pills and retry affordance
- [ ] Cross-org isolation renders `404` not `403` with `code:message` and copyable deployment name
