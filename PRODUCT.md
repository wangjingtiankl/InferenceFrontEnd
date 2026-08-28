# Product

## Register

product

## Platform

web

## Users

**Primary: ML / Platform engineers** operating the full LLM lifecycle inside an org-isolated console. They arrive with a job to do — ship a model, check a deployment, run an inference, or launch training — often mid-workflow, switching between local dev (`:5173` → `:3000` proxy) and deployed environments. They are comfortable with state machines, API keys, presigned uploads, and polling, but want the console to make orchestration observable, not to hide it.

A secondary audience of researchers and infra operators uses the same surface for datasets, quantization choices, GPU capacity, and billing/observability, but the product is shaped around the engineer who owns the model-to-inference path. No separate marketing audience; the console is the product.

## Product Purpose

InferenceFrontEnd is the **LLM lifecycle console for InferenceAndTrain** — the control-plane UI for model upload/versioning/detection → sizing & deploy planning → autoscaled, cold-start-aware deployments → gateway SSE inference (Playground) → datasets/training/quantization, with GPU catalog, API keys, billing, and observability.

Success in a session means an engineer can go from a weights file to a `ready` deployment to a streaming token response without leaving the console, with every async handoff (polling budgets, `503 cold_start` + `Retry-After`, `429` rate limiting, `ErrorEnvelope` with domain codes) shown plainly and recoverably. The console earns trust by behaving exactly like the platform it controls.

## Positioning

**One console for the full LLM loop** — the same org-scoped surface from weights to deployment to token stream to retrain. Nothing else collapses presigned upload, 14-family detection, sizing plans, deployment state machines (9-state) and training state machines (10-state), gateway SSE, and org isolation into a single observable path.

## Brand Personality

Precise · Calm · Instrumental. Voice is operator-grade and economical: labels name the thing, states name the state machine, errors carry `code: message` with a retry affordance. Visual personality extends the existing paper direction — pure white surfaces, clay/terracotta `oklch(0.58 0.14 35)` primary, sage `oklch(0.62 0.07 145)` accent, ink `oklch(0.21 0.015 55)` foreground, `Source Serif 4` for hierarchy and `Public Sans` for operation. The feel is archival and instrument-like: calm at the dashboard, deliberately dense where the task demands it. It should evoke confidence that the numbers and states are true, not delight for its own sake.

## Anti-references

Explicitly **not** a SaaS-cream generic dashboard. Avoid: warm beige/cream/sand body tints (`oklch` with hue 40–100, low chroma) as project default; identical card grids (icon + heading + text repeated); tiny uppercase tracked eyebrows over every section; numbered section scaffolds (`01 · About`); side-stripe `border-left` accents; `background-clip: text` gradient text; glassmorphism blur cards; and the hero-metric template (big number + small label + gradient accent). Also avoid marketing/landing-page energy, and the inverse cliché of an all-dark neon terminal — this is a lit operations room, not a code-art poster.

## Design Principles

1. **Practice what we deploy** — Console semantics mirror platform semantics. Org isolation (`?orgId`), dual auth (`credentials: include` vs `Bearer sk-*`), presigned 3-step upload, and polling contracts are visible contracts, not hidden plumbing.

2. **Show state, not chrome** — Every async system gets a legible status (detection `validating → available`, deployment `creating → provisioning → loading → ready`, training 10-state) with affordances for retry, cancel, and cold-start hold. Decoration never obscures state.

3. **One path, fully observable** — The happy path and the recovery path are equally designed. `ApiError` vs `GatewayApiError`, `503 Retry-After`, and cross-org `404` (not `403`) are first-class UI, not edge cases.

4. **Progressive density** — Calm overview, dense detail. Dashboard gives counts and gateway health; detail routes (ModelDetail, DeploymentDetail, TrainingDetail, Playground SSE) expose the full table, stream, and stage view when the operator chooses depth.

5. **Paper trust** — Archival readability is a feature. Contrast-first type (≥4.5:1 body, ≥3:1 large), capped line length, balanced headings, and restrained motion build credibility for long sessions.

## Accessibility & Inclusion

No formal WCAG conformance target declared yet. Implement best-effort accessibility with WCAG 2.1 AA as the working bar: maintain ≥4.5:1 body text contrast (≥3:1 large) against paper white, avoid color-only status encoding, ensure keyboard reachability and visible focus for all controls, and respect `prefers-reduced-motion` (crossfade/instant fallback for all transitions). Polling, SSE streaming, and error states must be announced or rendered as text, not only as color or animation. Formal target and audit to be established in a later pass.
