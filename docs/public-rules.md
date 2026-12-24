---
doc-type: guide
status: living
owner: src/pages/landing/
last-verified: 2026-12-24
verified-against: 377b9c2fe22f875c21d4a4a1e83331eb8a8f8107
verified-worktree: true
watch-paths:
  - openapi.yaml
  - src/lib/publicRateCard.generated.ts
trigger: changing public landing or /calculator pricing, claims, sovereignty promises, or contact surfaces
---

# Public surface red lines

Only durable business and compliance rules that tests cannot infer on their own. Layout, component styling, and section structure are owned by code; enforceable rules are owned by the tests listed below.

## Pricing & machine confidentiality

- Public surfaces (landing, `/calculator`, head/OG/JSON-LD) expose no machine facts: no band, card type/count, GPU, VRAM, provider, card-hour rate, duration multiplier, or window seconds.
- Public prices come exclusively from `src/lib/publicRateCard.generated.ts` (never hand-kept tables or hardcoded amounts in TSX). Unmeasured workloads show “按需报价”.
- Published price is a starting price (“起”); the authenticated console quote is the commitment. Do not advertise token-based billing, scale-to-zero for ¥0, competitor prices/discounts, or uncertified compliance badges.
- Training and evaluation show no prices or unit rates on the landing page—only job/run billing shape—and do not promise unshipped capabilities (e.g., locked quotes or pay-only-on-delivery).

## Ownership, claims & copy

- Base weights stay on ModelScope (read-only pull from upstream, cached on nodes, never stored in platform object storage). Use “导入” for base weights and “上传” only for LoRA adapters and datasets.
- Promise only provable sovereignty: requests/responses are not persisted to disk or fed back into training; only metering and error codes are retained. Any network-isolation claim must name the delivery form (annual private deployment license).
- Model-family counts follow the enum in `openapi.yaml`, not hardcoded historical numbers.

## Contact, demo & SEO

- Contact email, WeChat, and footer entity must not contain placeholder domains or fake data. Without `VITE_CONTACT_WECHAT_QR`, show text contact + copy actions only (no unscannable QR placeholder).
- Demo video must stay desensitized, muted autoplay, and captioned. No RUM data is sent unless `VITE_RUM_ENDPOINT` is configured.
- `index.html` and `en/index.html` title, description, OG, and FAQ JSON-LD must mirror visible copy; zh hero heading edits must pass the font-cmap guard.

## `/calculator`

- Client-side only: no business API calls or user-input submission (session probe and anonymous funnel beacon only).
- Compare only against the reader's own stack with a single reader-supplied monthly cost input. Empty cost renders “—”, never ¥0.
- Show the cost ratio only when self-host monthly cost is at least the same workload's monthly published price; when unpriced, hide ratio/difference claims and keep the self-host breakdown visible.

## Automated guards

- `src/pages/landing-pitch-copy.test.ts` · `src/pages/landing-vocabulary.test.ts` · `src/pages/sovereignty-claims.test.ts` · `src/pages/landing-section-index.test.ts` · `src/pages/landing-serif-coverage.test.tsx` · `src/i18n/locale.test.ts` · `src/pages/landing-pricing.test.tsx` · `src/pages/calculator-surface.test.ts` · `src/pages/calculator-selfhost-cost.test.ts` · `src/lib/publicRateCard.test.ts`
