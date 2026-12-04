# Worker brief

Read `AGENTS.md` first. It is the canonical repository guide; this file adds only worker-specific mechanics.

- Tests are in-process (`vitest` + jsdom + `mock/`). Do not start external services or require a network/database.
- Workers receive only `GH_TOKEN`. Never add payment/SMS/cloud credentials; use `VITE_MOCK=true` or stop and report the blocker.
- Serialize tasks that touch `pnpm-lock.yaml`; installs rewrite it.
- Use the focused commands in `AGENTS.md`; run `pnpm verify` only when the sibling backend checkout is available.
