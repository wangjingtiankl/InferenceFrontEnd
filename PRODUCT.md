---
doc-type: product
status: living
owner: src/pages/
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
verified-worktree: true
watch-paths:
  - src/lib/nav.ts
  - src/lib/resources/**
  - src/lib/states.ts
  - src/lib/publicRateCard.generated.ts
  - src/locales/en.json
  - src/locales/zh.json
  - openapi.yaml
trigger: changing product surfaces, lifecycle promises, pricing/funding, personas, or public claims
---

# Product

## Purpose

Togence is one org-isolated console for the LLM lifecycle: hub import and versioning → reserved deployment purchase → gateway inference → datasets/training/eval → billing and audit. The frontend is read-heavy and SSE-streaming; the backend SaasKit control plane owns auth, persistence, metering, and fulfilment.

The job is to take a ModelScope repository to a billed, autoscaled, OpenAI-compatible endpoint and back into a version without glue code, manual object storage, or GPU guesswork. Success is a live endpoint returning tokens in under two minutes, with every later artefact traceable to a version.

## Surfaces and users

One shared console serves three personas without separate products:

- **ML/platform engineers:** import, detection, versions, reserved declaration/purchase, deployment state, gateway keys, inference.
- **Researchers/fine-tuners:** datasets, LoRA/QLoRA jobs, checkpoints, derived versions, paired or single eval.
- **Ops/org admins:** org membership, API keys, wallet/invoices, observability, health, audit.

The public visitor sees the landing and `/calculator`. They are acquisition surfaces, not a second console: prove the lifecycle, then route to register/login or contact. Public pages never expose machine facts or call authenticated pricing APIs.

## Lifecycle contract

- Base weights enter as ModelScope links. Uploads are adapters and datasets; content is sha256-addressed and versions are immutable lineage.
- Tenant deployment is reserved-only: the buyer declares speed/context/peak concurrency, the platform quotes, and purchase starts the endpoint. The console never sizes or names a machine.
- Serverless estimate/create is a separate operator-only surface; it is not the tenant reserved path.
- Inference is cold-start-aware SSE. Training and eval are poll-driven; progress and verdicts come from the platform, never client inference.
- Billing shows settled CNY and the buyer's quote. Public price is a generated floor; the authenticated quote is the commitment.

## Positioning

**From sha256 to stream to statement in one org-scoped console.**

Detection, deployment, inference, lineage, eval, and billing are one loop rather than separate tools. The product's credibility is machine-readable state: explicit lifecycles, opaque machine fulfilment, versioned artefacts, and auditable money.

## Business model

- **Segments:** A1 hobby/free-tier seekers are not served. A2 OPC/prosumers are self-serve from a ¥10 top-up and form the proof/calibration layer. B applied AI teams are the second curve. C delivery studios and C′ independent consultants reach 国企/金融/政务 through licence resale; channel order is C/C′ → B → A2.
- **Sellable unit:** a dedicated endpoint duration package quoted for the buyer's own declaration. There is no published band × duration table and no hourly endpoint SKU. Internal card-hour economics remain operator-only.
- **Funding:** prepaid balance plus contract transfer. Auto-top-up is a mandate on the balance, not a subscription. Grants are deposit-gated; there is no unconditional signup credit.
- **Private deploy:** the sellable form is a per-environment-year private-deployment licence including maintenance. A VPC-bound deployment may claim component convergence only; it may not claim traffic never enters the platform network.
- **Targets:** unit gross margin after infrastructure >55%; B-class NDR >130%; free-tier spot cost ≤¥30k/month.
- **Claims:** never promise data stays out of the network without naming the delivery form; never claim a competitor discount percentage; never revive “scale to zero for ¥0.”

## Brand and anti-references

Precise, restrained, engineered: enterprise black, hairline borders, indigo as the only saturated signal, serif titles, mono machine facts. Reject generic SaaS templates, cream washes, glassmorphism, gradient text, decorative side stripes, hero-metric blocks, and numbered sections without a real sequence.

`DESIGN.md` owns enforceable visual rules and the token mirror. This document owns why those choices fit the product.

## Design principles

1. **State is the interface.** Poll explicit lifecycles, disable illegal transitions, and surface `Retry-After`/cold start as first-class states.
2. **Derive, do not guess.** The platform solves machines and prices; the console declares intent and refuses to invent missing evidence.
3. **Lineage is product.** Content addressing, immutable versions, and `outputVersionId` make training and rollback auditable.
4. **Auth surfaces never mix.** Cookie control plane and bearer gateway are visually and semantically distinct.
5. **Cost sits beside the declaration.** Show one quote/amount, never rate, machine quantity, or measured cost.

## Accessibility and quality

Maintain WCAG AA without expanding scope: text contrast, visible keyboard focus, reduced-motion fallbacks, state not conveyed by colour alone, and readable prose widths. State colour belongs to `stateBadge()`; machine-produced values use mono type.

`pnpm verify` is the full pre-push gate and needs the sibling backend for generated-artifact drift. `repo-guards` CI runs backend-less agent-context and documentation guards. Accessibility remains manual plus token/design guards; do not claim automated CI coverage that does not exist.
