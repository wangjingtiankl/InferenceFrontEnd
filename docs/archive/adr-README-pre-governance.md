---
doc-type: archive
status: point-in-time — pre-Phase-3 hand-maintained ADR index
archived-from: docs/adr/README.md
last-verified: 2026-12-04
verified-against: 4826d178902f72e7adf5748340186991140c628a
---

# Frontend architecture decision records
These records preserve non-obvious frontend decisions, constraints, and incident lessons. Backend ADRs remain in the sibling `InferenceAndTrain` repository and keep their own numbering.
| ADR | Decision | Source comments |
|---|---|---:|
| [0001](0001-comment-policy-and-ratchet.md) | Keep prose decisions out of first-party code comments | — |
| [0002](0002-deterministic-agent-toolchain-pins.md) | Deterministic agent toolchain pins | 1 |
| [0003](0003-standalone-demo-project-boundary.md) | Standalone demo project boundary | 2 |
| [0004](0004-api-origin-and-transport-prefix-contract.md) | API origin and transport prefix contract | 3 |
| [0005](0005-mock-runtime-state-and-demo-credentials.md) | Mock runtime state and demo credentials | 5 |
| [0006](0006-closed-auth-ui-flag-is-build-time-state.md) | Closed-auth UI flag is build-time state | 3 |
| [0007](0007-registration-closure-is-backend-authoritative.md) | Registration closure is backend-authoritative | 4 |
| [0008](0008-compose-runtime-upstream-configuration.md) | Compose runtime upstream configuration | 3 |
| [0009](0009-lf-normalization-protects-byte-exact-openapi-checks.md) | LF normalization protects byte-exact OpenAPI checks | 9 |
| [0010](0010-pre-push-hook-is-the-release-gate.md) | Pre-push hook is the release gate | 2 |
| [0011](0011-zcode-ignore-synchronization-boundary.md) | ZCode ignore synchronization boundary | 2 |
| [0012](0012-pnpm-build-approval-must-exist-before-install.md) | pnpm build approval must exist before install | 2 |
| [0013](0013-prepare-hook-installation-is-a-docker-no-op.md) | Prepare hook installation is a Docker no-op | 2 |
| [0014](0014-nginx-runtime-template-substitution.md) | nginx runtime template substitution | 4 |
| [0015](0015-mock-only-email-login-keeps-the-demo-recordable.md) | Mock-only email login keeps the demo recordable | 7 |
| [0016](0016-demo-recording-viewport-and-wall-clock-timebase.md) | Demo recording viewport and wall-clock timebase | 9 |
| [0017](0017-repo-owned-stale-dev-server-cleanup.md) | Repo-owned stale dev-server cleanup | 2 |
| [0018](0018-dark-recording-theme-for-terminal-readability.md) | Dark recording theme for terminal readability | 3 |
| [0019](0019-deterministic-demo-locale-pin.md) | Deterministic demo locale pin | 1 |
| [0020](0020-playwright-keepalive-preserves-media-time.md) | Playwright keepalive preserves media time | 4 |
| [0021](0021-short-focus-capture-timeout-avoids-render-stalls.md) | Short focus-capture timeout avoids render stalls | 2 |
| [0022](0022-mock-readiness-timing-and-cookie-forwarding.md) | Mock readiness timing and cookie forwarding | 3 |
| [0023](0023-deterministic-render-transcode-and-trim-contract.md) | Deterministic render transcode and trim contract | 8 |
| [0024](0024-resolve-remotion-composition-per-language.md) | Resolve Remotion composition per language | 3 |
| [0025](0025-interior-anchor-demo-camera-push-in.md) | Interior-anchor demo camera push-in | 1 |
| [0026](0026-same-origin-edge-and-csp-connect-origins.md) | Same-origin edge and CSP connect origins | 6 |
| [0027](0027-ipv4-loopback-for-container-health-checks.md) | IPv4 loopback for container health checks | 1 |
| [0028](0028-external-backend-and-honest-readiness.md) | External backend and honest readiness | 6 |
| [0029](0029-english-public-entry-and-published-copy.md) | English public entry and published copy | 12 |
| [0030](0030-first-paint-theme-bootstrap-and-legacy-key-compatibility.md) | First-paint theme bootstrap and legacy key compatibility | 5 |
| [0031](0031-self-hosted-font-delivery.md) | Self-hosted font delivery | 3 |
| [0032](0032-runtime-upstream-dns-resolution.md) | Runtime upstream DNS resolution | 3 |
| [0033](0033-hsts-only-at-the-tls-termination-point.md) | HSTS only at the TLS termination point | 1 |
| [0034](0034-source-maps-remain-private-build-artifacts.md) | Source maps remain private build artifacts | 2 |
| [0035](0035-spa-html-cache-and-header-inheritance-contract.md) | SPA HTML cache and header inheritance contract | 7 |
| [0036](0036-spa-fallback-preserves-real-root-assets.md) | SPA fallback preserves real root assets | 3 |
| [0037](0037-boundary-anchored-api-proxy-contract.md) | Boundary-anchored API proxy contract | 14 |
| [0038](0038-patched-undici-line-for-the-test-dependency-chain.md) | Patched undici line for the test dependency chain | 2 |
| [0039](0039-apple-touch-icon-uses-an-unrounded-full-bleed-tile.md) | Apple touch icon uses an unrounded full-bleed tile | 1 |
| [0040](0040-standalone-open-graph-card-source-contract.md) | Standalone Open Graph card source contract | 2 |
| [0041](0041-design-token-documentation-mirror-gate.md) | Design-token documentation mirror gate | 4 |
| [0042](0042-design-mirror-scope-and-exclusions.md) | Design mirror scope and exclusions | 6 |
| [0043](0043-design-token-key-and-radius-mapping.md) | Design-token key and radius mapping | 2 |
| [0044](0044-documentation-guard-policy.md) | Documentation guard policy | 8 |
| [0045](0045-declared-retired-documentation-paths.md) | Declared-retired documentation paths | 4 |
| [0046](0046-body-only-normalized-freshness-comparison.md) | Body-only normalized freshness comparison | 1 |
| [0047](0047-commit-ancestry-rule-for-verification-stamps.md) | Commit ancestry rule for verification stamps | 15 |
| [0048](0048-working-tree-documentation-verification.md) | Working-tree documentation verification | 2 |
| [0049](0049-point-in-time-documentation-exemption.md) | Point-in-time documentation exemption | 4 |
| [0050](0050-generated-files-are-excluded-from-token-debt.md) | Generated files are excluded from token debt | 1 |
| [0051](0051-color-debt-heuristic-balances-false-positives-and-coverage.md) | Color debt heuristic balances false positives and coverage | 9 |
| [0052](0052-token-guard-category-exemptions.md) | Token-guard category exemptions | 2 |
| [0053](0053-token-baseline-format-compatibility.md) | Token baseline format compatibility | 1 |
| [0054](0054-hook-installation-is-optional-outside-git-checkouts.md) | Hook installation is optional outside git checkouts | 2 |
| [0055](0055-release-automation-addresses-invisible-production-drift.md) | Release automation addresses invisible production drift | 4 |
| [0056](0056-release-dry-run-is-the-safe-default.md) | Release dry run is the safe default | 3 |
| [0057](0057-clear-old-console-chunks-before-image-copy.md) | Clear old console chunks before image copy | 5 |
| [0058](0058-console-cutover-does-not-rebuild-backend-dependencies.md) | Console cutover does not rebuild backend dependencies | 3 |
| [0059](0059-production-flags-are-centralized-in-release-code.md) | Production flags are centralized in release code | 2 |
| [0060](0060-windows-command-execution-boundaries.md) | Windows command execution boundaries | 2 |
| [0061](0061-release-only-a-clean-head-build.md) | Release only a clean HEAD build | 1 |
| [0062](0062-verification-runs-again-at-release-time.md) | Verification runs again at release time | 1 |
| [0063](0063-dry-run-and-apply-share-one-cutover-implementation.md) | Dry run and apply share one cutover implementation | 3 |
| [0064](0064-live-release-verification.md) | Live release verification | 1 |
| [0065](0065-openapi-synchronization-and-public-filtering.md) | OpenAPI synchronization and public filtering | 7 |
| [0066](0066-observable-build-identity-across-release-surfaces.md) | Observable build identity across release surfaces | 16 |
| [0067](0067-paper-depth-comes-from-hairlines-before-shadow.md) | Paper depth comes from hairlines before shadow | 1 |
| [0068](0068-landing-philosophy-token-source.md) | Landing philosophy token source | 1 |
| [0069](0069-accent-roles-and-alpha-modifier-channel-tokens.md) | Accent roles and alpha-modifier channel tokens | 11 |
| [0070](0070-light-theme-remapping-keeps-terminal-dark.md) | Light theme remapping keeps terminal dark | 1 |
| [0071](0071-dark-elevation-uses-borders-and-glow.md) | Dark elevation uses borders and glow | 2 |
| [0072](0072-dark-fallbacks-for-legacy-white-and-code-surfaces.md) | Dark fallbacks for legacy white and code surfaces | 2 |
| [0073](0073-cjk-serif-coverage-and-language-fallback.md) | CJK serif coverage and language fallback | 6 |
| [0074](0074-shared-display-font-stack-source.md) | Shared display font stack source | 4 |
| [0075](0075-shared-reveal-and-ambient-timing.md) | Shared reveal and ambient timing | 4 |
| [0076](0076-easing-and-stagger-semantics.md) | Easing and stagger semantics | 3 |
| [0077](0077-hero-gradient-contrast-and-alpha-channels.md) | Hero gradient contrast and alpha channels | 1 |
| [0078](0078-hover-only-chevron-motion-limits-offscreen-cost.md) | Hover-only chevron motion limits offscreen cost | 1 |
| [0079](0079-landing-reveal-cascade-ordering.md) | Landing reveal cascade ordering | 4 |
| [0080](0080-use-case-rotation-timer-and-progress-line-stay-synchronized.md) | Use-case rotation timer and progress line stay synchronized | 1 |
| [0081](0081-closed-loop-reduced-motion-terminal-frame.md) | Closed-loop reduced-motion terminal frame | 1 |
| [0082](0082-stream-ambience-geometry-across-narrow-screens.md) | Stream ambience geometry across narrow screens | 3 |
| [0083](0083-native-control-theming-and-clipping-contract.md) | Native control theming and clipping contract | 3 |
| [0084](0084-landing-theme-override-beats-all-cascade-sources.md) | Landing theme override beats all cascade sources | 1 |
| [0085](0085-print-and-screenshot-visibility-without-intersectionobserver.md) | Print and screenshot visibility without IntersectionObserver | 1 |
| [0086](0086-single-blueprint-paper-texture-and-masking.md) | Single blueprint paper texture and masking | 3 |
| [0087](0087-crosshair-writes-css-variables-directly.md) | Crosshair writes CSS variables directly | 1 |
| [0088](0088-hero-title-sizing-follows-column-width-and-language.md) | Hero title sizing follows column width and language | 2 |
| [0089](0089-closed-loop-portability-theme-and-timeline-contract.md) | Closed-loop portability theme and timeline contract | 1 |
| [0090](0090-closed-loop-responsive-and-svg-geometry-rules.md) | Closed-loop responsive and SVG geometry rules | 6 |
| [0091](0091-table-rows-avoid-cross-browser-transforms.md) | Table rows avoid cross-browser transforms | 1 |
| [0092](0092-semantic-type-scale-and-shared-eyebrow.md) | Semantic type scale and shared eyebrow | 3 |
| [0093](0093-mock-demo-key-injection-is-mock-only.md) | Mock demo-key injection is mock-only | 2 |
| [0094](0094-mock-mode-ui-strip-is-excluded-from-tests.md) | Mock-mode UI strip is excluded from tests | 4 |
| [0095](0095-referral-attribution-and-deposit-gated-binding.md) | Referral attribution and deposit-gated binding | 40 |
| [0096](0096-control-plane-and-gateway-transport-contracts.md) | Control-plane and gateway transport contracts | 159 |
| [0097](0097-console-navigation-target-allowlist.md) | Console navigation target allowlist | 21 |
| [0098](0098-independent-closure-flags-and-shared-runtime-constants.md) | Independent closure flags and shared runtime constants | 22 |
| [0099](0099-honest-dataset-row-counts.md) | Honest dataset row counts | 3 |
| [0100](0100-deployment-purchase-promise-and-cold-start-views.md) | Deployment purchase promise and cold-start views | 43 |
| [0101](0101-reserved-menu-matrix-and-speech-arm.md) | Reserved menu matrix and speech arm | 40 |
| [0102](0102-error-meaning-and-remediation-taxonomy.md) | Error meaning and remediation taxonomy | 210 |
| [0103](0103-customer-charged-evaluation-fee-semantics.md) | Customer charged evaluation fee semantics | 17 |
| [0104](0104-shared-display-formatting-and-clipboard-conventions.md) | Shared display formatting and clipboard conventions | 24 |
| [0105](0105-generated-operator-gpu-band-ledger.md) | Generated operator GPU band ledger | 25 |
| [0106](0106-bounded-memory-content-hashing.md) | Bounded-memory content hashing | 13 |
| [0107](0107-keyset-walk-identity-guard.md) | Keyset walk identity guard | 32 |
| [0108](0108-mock-mode-visibility-and-test-isolation.md) | Mock mode visibility and test isolation | 12 |
| [0109](0109-route-manifest-ownership-and-mobile-reachability.md) | Route manifest ownership and mobile reachability | 15 |
| [0110](0110-uuid-organization-identity-boundary.md) | UUID organization identity boundary | 13 |
| [0111](0111-presigned-download-egress-contract.md) | Presigned download egress contract | 46 |
| [0112](0112-public-route-locale-contract.md) | Public route locale contract | 1 |
| [0113](0113-generated-public-rate-card-and-machine-fact-boundary.md) | Generated public rate card and machine-fact boundary | 44 |
| [0114](0114-public-self-host-calculator-assumptions.md) | Public self-host calculator assumptions | 74 |
| [0115](0115-org-scoped-query-and-mutation-mechanism.md) | Org-scoped query and mutation mechanism | 11 |
| [0116](0116-query-cache-singleton-for-session-teardown.md) | Query cache singleton for session teardown | 2 |
| [0117](0117-telemetry-privacy-and-delivery-budgets.md) | Telemetry privacy and delivery budgets | 83 |
| [0118](0118-gateway-caller-retry-policy.md) | Gateway caller retry policy | 46 |
| [0119](0119-resource-lifecycle-state-registry.md) | Resource lifecycle state registry | 19 |
| [0120](0120-persisted-key-registry-and-session-teardown.md) | Persisted key registry and session teardown | 39 |
| [0121](0121-theme-initialization-and-cross-tab-synchronization.md) | Theme initialization and cross-tab synchronization | 1 |
| [0122](0122-upload-orchestration-and-write-once-deduplication.md) | Upload orchestration and write-once deduplication | 49 |
| [0123](0123-reduced-motion-count-up-animation.md) | Reduced-motion count-up animation | 3 |
| [0124](0124-condition-triggered-panel-opening.md) | Condition-triggered panel opening | 8 |
| [0125](0125-gateway-key-storage-and-safe-navigation-urls.md) | Gateway key storage and safe navigation URLs | 11 |
| [0126](0126-app-route-loading-and-coverage.md) | App route loading and coverage | 9 |
| [0127](0127-protected-route-return-destination.md) | Protected-route return destination | 1 |
| [0128](0128-public-language-follows-url-without-changing-preference.md) | Public language follows URL without changing preference | 4 |
| [0129](0129-anonymous-protected-route-page-views.md) | Anonymous protected-route page views | 1 |
| [0130](0130-public-admin-and-not-found-route-boundaries.md) | Public, admin, and not-found route boundaries | 3 |
| [0131](0131-css-import-order-is-the-cascade.md) | CSS import order is the cascade | 2 |
| [0132](0132-global-client-error-reporting.md) | Global client error reporting | 2 |
| [0133](0133-development-and-compose-proxy-parity.md) | Development and compose proxy parity | 32 |
| [0134](0134-hashed-assets-alone-are-immutable.md) | Hashed assets alone are immutable | 2 |
| [0135](0135-english-routes-require-the-english-document.md) | English routes require the English document | 11 |
| [0136](0136-locale-storage-fails-soft.md) | Locale storage fails soft | 2 |
| [0137](0137-interpolation-counts-must-render.md) | Interpolation counts must render | 13 |
| [0138](0138-dead-key-detection-models-real-i18next-reads.md) | Dead-key detection models real i18next reads | 16 |
| [0139](0139-static-translation-keys-must-resolve.md) | Static translation keys must resolve | 16 |
| [0140](0140-legal-copy-is-language-specific-and-structurally-stable.md) | Legal copy is language-specific and structurally stable | 8 |
| [0141](0141-document-head-copy-exactly-mirrors-visible-copy.md) | Document-head copy exactly mirrors visible copy | 7 |
| [0142](0142-operator-capability-copy-stays-out-of-public-bundles.md) | Operator capability copy stays out of public bundles | 31 |
| [0143](0143-dynamic-i18n-keys-retain-autocomplete-safely.md) | Dynamic i18n keys retain autocomplete safely | 4 |
| [0144](0144-refresh-is-silent-for-an-existing-session.md) | Refresh is silent for an existing session | 6 |
| [0145](0145-mock-otp-codes-never-leak-into-production-typing.md) | Mock OTP codes never leak into production typing | 1 |
| [0146](0146-definitive-and-transient-auth-failures-differ.md) | Definitive and transient auth failures differ | 3 |
| [0147](0147-phone-login-refusal-drives-registration.md) | Phone login refusal drives registration | 3 |
| [0148](0148-optimistic-locale-changes-roll-back-as-one-unit.md) | Optimistic locale changes roll back as one unit | 2 |
| [0149](0149-persisted-org-ids-must-be-legally-sendable.md) | Persisted org ids must be legally sendable | 6 |
| [0150](0150-one-shared-fetch-and-xhr-test-double.md) | One shared fetch and XHR test double | 9 |
| [0151](0151-response-text-and-json-must-describe-one-body.md) | Response text and json must describe one body | 5 |
| [0152](0152-unmatched-fetch-stubs-fail-closed.md) | Unmatched fetch stubs fail closed | 1 |
| [0153](0153-presigned-uploads-use-an-xhr-double.md) | Presigned uploads use an XHR double | 1 |
| [0154](0154-minimal-react-hook-harness-replaces-testing-library.md) | Minimal React hook harness replaces Testing Library | 4 |
| [0155](0155-microtasks-and-macrotasks-are-flushed-separately.md) | Microtasks and macrotasks are flushed separately | 8 |
| [0156](0156-console-wire-aliases-follow-the-generated-contract.md) | Console wire aliases follow the generated contract | 2 |
| [0157](0157-hand-refinements-are-limited-to-known-schema-looseness.md) | Hand refinements are limited to known schema looseness | 5 |
| [0158](0158-apierror-uses-a-flattened-envelope.md) | ApiError uses a flattened envelope | 3 |
| [0159](0159-detection-results-are-required-where-the-ui-dereferences-them.md) | Detection results are required where the UI dereferences them | 3 |
| [0160](0160-model-versions-carry-required-detection-and-lineage-facts.md) | Model versions carry required detection and lineage facts | 3 |
| [0161](0161-model-provenance-has-explicit-wire-semantics.md) | Model provenance has explicit wire semantics | 4 |
| [0162](0162-reserved-deployment-stores-the-purchased-usage-promise.md) | Reserved deployment stores the purchased usage promise | 6 |
| [0163](0163-deployment-is-a-purchase-promise-not-machine-facts.md) | Deployment is a purchase promise, not machine facts | 8 |
| [0164](0164-deployment-timeline-and-failure-are-durable-read-models.md) | Deployment timeline and failure are durable read models | 6 |
| [0165](0165-inference-billing-exposes-money-not-cost-basis.md) | Inference billing exposes money, not cost basis | 10 |
| [0166](0166-eval-charges-have-one-money-slot.md) | Eval charges have one money slot | 9 |
| [0167](0167-eval-quotes-hide-the-price-basis.md) | Eval quotes hide the price basis | 9 |
| [0168](0168-eval-scorer-configuration-is-discriminated.md) | Eval scorer configuration is discriminated | 5 |
| [0169](0169-eval-leg-results-and-reports-expose-only-tenant-facts.md) | Eval leg results and reports expose only tenant facts | 11 |
| [0170](0170-single-mode-eval-has-no-winner-comparison.md) | Single-mode eval has no winner comparison | 5 |
| [0171](0171-eval-run-is-a-promise-and-a-price.md) | Eval run is a promise and a price | 7 |
| [0172](0172-hub-import-returns-a-complete-multi-part-result.md) | Hub import returns a complete multi-part result | 5 |
| [0173](0173-framework-payloads-are-hand-written-where-no-schema-exists.md) | Framework payloads are hand-written where no schema exists | 2 |
| [0174](0174-api-key-wire-shape-preserves-the-one-time-secret.md) | API key wire shape preserves the one-time secret | 2 |
| [0175](0175-wire-wrappers-are-checked-against-openapi-key-sets.md) | Wire wrappers are checked against OpenAPI key sets | 29 |
| [0176](0176-reserved-quote-verdicts-are-checked-arm-by-arm.md) | Reserved quote verdicts are checked arm by arm | 6 |
| [0177](0177-compatibility-wrappers-use-the-matching-assertion-mode.md) | Compatibility wrappers use the matching assertion mode | 12 |
| [0178](0178-domain-specific-wire-subsets-preserve-intentional-omissions.md) | Domain-specific wire subsets preserve intentional omissions | 7 |
| [0179](0179-build-identity-is-injected-and-reported.md) | Build identity is injected and reported | 1 |
| [0180](0180-referral-bind-refusals-are-decision-bodies.md) | Referral bind refusals are decision bodies | 7 |
| [0181](0181-referral-channel-enum-is-pinned-to-the-wire.md) | Referral channel enum is pinned to the wire | 3 |
| [0182](0182-announcements-are-platform-level-and-cta-safe.md) | Announcements are platform-level and CTA-safe | 12 |
| [0183](0183-resource-modules-own-named-wire-wrappers.md) | Resource modules own named wire wrappers | 13 |
| [0184](0184-api-key-creation-validates-presence-not-a-prefix.md) | API key creation validates presence, not a prefix | 6 |
| [0185](0185-artifact-upload-and-download-preserve-endpoint-specific-payloads.md) | Artifact upload and download preserve endpoint-specific payloads | 10 |
| [0186](0186-audit-reads-preserve-filter-envelope-and-cursor-semantics.md) | Audit reads preserve filter, envelope, and cursor semantics | 22 |
| [0187](0187-billing-exposes-money-and-consistent-snapshots.md) | Billing exposes money and consistent snapshots | 22 |
| [0188](0188-contract-settlement-keeps-balance-and-grant-facts-separate.md) | Contract settlement keeps balance and grant facts separate | 10 |
| [0189](0189-generated-types-remain-the-default-source.md) | Generated types remain the default source | 3 |
| [0190](0190-list-totals-are-filtered-org-counts-not-page-caps.md) | List totals are filtered org counts, not page caps | 11 |
| [0191](0191-deployment-lifecycle-keeps-reserved-and-metered-boundaries-explicit.md) | Deployment lifecycle keeps reserved and metered boundaries explicit | 15 |
| [0192](0192-eval-reads-preserve-multi-part-and-charge-semantics.md) | Eval reads preserve multi-part and charge semantics | 7 |
| [0193](0193-hub-import-returns-the-whole-post-envelope-payload.md) | Hub import returns the whole post-envelope payload | 7 |
| [0194](0194-product-invoices-own-their-route-and-trade-identity.md) | Product invoices own their route and trade identity | 10 |
| [0195](0195-member-routes-carry-org-id-in-the-path.md) | Member routes carry org id in the path | 3 |
| [0196](0196-model-deletion-and-adapter-creation-are-explicit.md) | Model deletion and adapter creation are explicit | 20 |
| [0197](0197-notification-inbox-is-session-scoped-and-cta-safe.md) | Notification inbox is session-scoped and CTA-safe | 16 |
| [0198](0198-projects-are-attribution-labels-not-platform-users.md) | Projects are attribution labels, not platform users | 12 |
| [0199](0199-reserved-purchase-is-requirement-in-and-package-out.md) | Reserved purchase is requirement in and package out | 21 |
| [0200](0200-reserved-startup-class-and-estimate-are-measured-facts.md) | Reserved startup class and estimate are measured facts | 9 |
| [0201](0201-reserved-menus-and-refusals-use-platform-owned-packets.md) | Reserved menus and refusals use platform-owned packets | 6 |
| [0202](0202-reserved-declarations-have-token-and-speech-arms.md) | Reserved declarations have token and speech arms | 4 |
| [0203](0203-reserved-refusal-codes-have-distinct-remedies.md) | Reserved refusal codes have distinct remedies | 14 |
| [0204](0204-reserved-price-and-renewal-are-server-owned-operations.md) | Reserved price and renewal are server-owned operations | 2 |
| [0205](0205-serverless-sizing-keeps-compatibility-without-machine-exposure.md) | Serverless sizing keeps compatibility without machine exposure | 9 |
| [0206](0206-training-detail-has-one-source-for-progress.md) | Training detail has one source for progress | 2 |
| [0207](0207-authentication-closure-replaces-auth-forms-without-opening-registration.md) | Authentication closure replaces auth forms without opening registration | 2 |
| [0208](0208-auth-split-layout-keeps-brand-hierarchy-and-avoids-duplicate-brand-copy.md) | Auth split layout keeps brand hierarchy and avoids duplicate brand copy | 2 |
| [0209](0209-auth-lifecycle-demo-is-a-deliberate-subset-with-a-reduced-motion-endpoint.md) | Auth lifecycle demo is a deliberate subset with a reduced-motion endpoint | 2 |
| [0210](0210-landing-closed-loop-figure-localizes-copy-and-delegates-color-to-css.md) | Landing closed-loop figure localizes copy and delegates color to CSS | 5 |
| [0211](0211-closed-loop-text-measurement-and-mobile-fallback-preserve-comprehension.md) | Closed-loop text measurement and mobile fallback preserve comprehension | 4 |
| [0212](0212-closed-loop-payloads-tell-a-single-moving-not-copying-story.md) | Closed-loop payloads tell a single moving-not-copying story | 2 |
| [0213](0213-shockwave-ring-coordinates-are-runtime-derived.md) | Shockwave ring coordinates are runtime-derived | 1 |
| [0214](0214-command-palette-memoization-follows-react-i18next-function-identity.md) | Command palette memoization follows react-i18next function identity | 7 |
| [0215](0215-command-palette-searches-the-white-labelled-deployment-promise.md) | Command palette searches the white-labelled deployment promise | 2 |
| [0216](0216-command-palette-clamps-selection-during-render-and-restores-the-visible-trigger.md) | Command palette clamps selection during render and restores the visible trigger | 7 |
| [0217](0217-contact-dialog-keeps-copy-localizable-and-clipboard-use-compatible.md) | Contact dialog keeps copy localizable and clipboard use compatible | 3 |
| [0218](0218-copyable-identifiers-use-one-explicit-truncation-contract.md) | Copyable identifiers use one explicit truncation contract | 2 |
| [0219](0219-demo-video-is-a-pre-rendered-asset-with-native-accessible-controls.md) | Demo video is a pre-rendered asset with native accessible controls | 2 |
| [0220](0220-error-boundary-tests-opt-into-react-19-act-and-suppress-expected-crash-logging.md) | Error-boundary tests opt into React 19 act and suppress expected crash logging | 3 |
| [0221](0221-route-error-boundary-preserves-chrome-correlation-and-recovery.md) | Route error boundary preserves chrome, correlation, and recovery | 10 |
| [0222](0222-health-probe-calls-the-root-ready-endpoint-without-org-scoping.md) | Health probe calls the root ready endpoint without org scoping | 4 |
| [0223](0223-json-search-highlighting-escapes-data-query-and-replacement-independently.md) | JSON search highlighting escapes data, query, and replacement independently | 6 |
| [0224](0224-language-switch-separates-console-preference-from-public-url-navigation.md) | Language switch separates console preference from public URL navigation | 4 |
| [0225](0225-nonessential-ui-preferences-degrade-safely-when-storage-is-unavailable.md) | Nonessential UI preferences degrade safely when storage is unavailable | 2 |
| [0226](0226-pinned-announcements-are-the-only-layout-level-interruption.md) | Pinned announcements are the only Layout-level interruption | 4 |
| [0227](0227-mobile-navigation-is-manifest-derived-with-explicit-layering.md) | Mobile navigation is manifest-derived with explicit layering | 6 |
| [0228](0228-console-chrome-makes-mock-mode-and-org-reconciliation-visible.md) | Console chrome makes mock mode and org reconciliation visible | 2 |
| [0229](0229-brand-artwork-is-approved-currentcolor-aware-and-theme-adaptive.md) | Brand artwork is approved, currentColor-aware, and theme-adaptive | 2 |
| [0230](0230-mock-mode-is-build-time-isolated-and-visibly-identified.md) | Mock mode is build-time, isolated, and visibly identified | 13 |
| [0231](0231-mock-strip-tests-account-for-react-19-and-announce-status-accessibly.md) | Mock strip tests account for React 19 and announce status accessibly | 2 |
| [0232](0232-org-picker-uses-one-event-handoff-with-an-empty-membership-fallback.md) | Org picker uses one event handoff with an empty-membership fallback | 8 |
| [0233](0233-org-guard-owns-shared-spacing-and-distinct-blocked-states.md) | Org guard owns shared spacing and distinct blocked states | 5 |
| [0234](0234-org-route-tests-clean-up-every-mounted-root.md) | Org route tests clean up every mounted root | 3 |
| [0235](0235-protected-urls-carry-truthful-validated-org-context.md) | Protected URLs carry truthful validated org context | 1 |
| [0236](0236-org-navigation-marker-is-read-during-render-to-prevent-stale-param-reversion.md) | Org navigation marker is read during render to prevent stale-param reversion | 5 |
| [0237](0237-org-gate-fallback-stays-local-to-avoid-an-import-cycle.md) | Org gate fallback stays local to avoid an import cycle | 1 |
| [0238](0238-phone-otp-surfaces-are-chosen-before-verification.md) | Phone OTP surfaces are chosen before verification | 1 |
| [0239](0239-project-attribution-offers-active-projects-and-preserves-the-unattributed-default.md) | Project attribution offers active projects and preserves the unattributed default | 5 |
| [0240](0240-public-links-preserve-the-active-public-locale.md) | Public links preserve the active public locale | 1 |
| [0241](0241-referral-binding-is-once-per-org-nonblocking-and-strictmode-safe.md) | Referral binding is once-per-org, nonblocking, and StrictMode-safe | 4 |
| [0242](0242-serverless-estimate-and-create-enforce-the-white-label-operator-contract.md) | Serverless estimate and create enforce the white-label operator contract | 9 |
| [0243](0243-wizard-done-state-takes-precedence-over-locked-during-deep-links.md) | Wizard done state takes precedence over locked during deep links | 3 |
| [0244](0244-ambient-streams-use-measured-language-safe-lanes.md) | Ambient streams use measured language-safe lanes | 20 |
| [0245](0245-linked-rows-use-a-stretched-link-with-sibling-controls.md) | Linked rows use a stretched link with sibling controls | 9 |
| [0246](0246-terminal-cards-expose-an-explicit-dark-surface-variant.md) | Terminal cards expose an explicit dark-surface variant | 1 |
| [0247](0247-status-charts-preserve-semantic-color-and-total-relative-lengths.md) | Status charts preserve semantic color and total-relative lengths | 2 |
| [0248](0248-closed-loop-dom-writes-use-css-variables-to-survive-the-svg-cascade.md) | Closed-loop DOM writes use CSS variables to survive the SVG cascade | 6 |
| [0249](0249-closed-loop-scene-copy-is-injected-and-flow-light-period-is-path-derived.md) | Closed-loop scene copy is injected and flow-light period is path-derived | 2 |
| [0250](0250-closed-loop-engine-has-one-timeline-for-live-and-reduced-rendering.md) | Closed-loop engine has one timeline for live and reduced rendering | 4 |
| [0251](0251-css-and-script-animation-durations-share-the-fourteen-second-loop.md) | CSS and script animation durations share the fourteen-second loop | 1 |
| [0252](0252-svg-measurement-failure-falls-back-to-the-static-jsx-scene.md) | SVG measurement failure falls back to the static JSX scene | 1 |
| [0253](0253-missing-scene-wiring-fails-loudly.md) | Missing scene wiring fails loudly | 1 |
| [0254](0254-engine-created-svg-nodes-are-removed-for-strictmode-remounts.md) | Engine-created SVG nodes are removed for StrictMode remounts | 2 |
| [0255](0255-deployment-relative-time-removes-the-loop-seam-as-a-special-case.md) | Deployment-relative time removes the loop seam as a special case | 2 |
| [0256](0256-removed-css-animations-are-tolerated-during-timeline-synchronization.md) | Removed CSS animations are tolerated during timeline synchronization | 1 |
| [0257](0257-reduced-motion-freezes-after-the-three-numbers-reach-home.md) | Reduced motion freezes after the three numbers reach home | 1 |
| [0258](0258-offscreen-closed-loop-playback-pauses.md) | Offscreen closed-loop playback pauses | 1 |
| [0259](0259-engine-can-draw-before-localized-copy-is-ready.md) | Engine can draw before localized copy is ready | 1 |
| [0260](0260-closed-loop-seam-placement-front-loads-the-story.md) | Closed-loop seam placement front-loads the story | 3 |
| [0261](0261-closed-loop-geometry-is-pre-sampled-with-one-typed-array-assertion.md) | Closed-loop geometry is pre-sampled with one typed-array assertion | 3 |
| [0262](0262-ticket-readability-sets-the-reflow-speed.md) | Ticket readability sets the reflow speed | 1 |
| [0263](0263-phase-and-window-math-wrap-across-the-loop-seam.md) | Phase and window math wrap across the loop seam | 2 |
| [0264](0264-velocity-transitions-converge-and-short-segments-interpolate-linearly.md) | Velocity transitions converge and short segments interpolate linearly | 2 |
| [0265](0265-time-and-arc-length-inversion-share-one-sampled-curve.md) | Time and arc-length inversion share one sampled curve | 2 |
| [0266](0266-closed-loop-renderer-keeps-colors-themeable-and-respects-css-geometry-precedence.md) | Closed-loop renderer keeps colors themeable and respects CSS geometry precedence | 2 |
| [0267](0267-text-wipes-use-measured-boundaries-and-stable-anchors.md) | Text wipes use measured boundaries and stable anchors | 6 |
| [0268](0268-flow-light-cadence-is-derived-from-path-length.md) | Flow-light cadence is derived from path length | 1 |
| [0269](0269-ticket-fan-spacing-and-orientation-follow-measured-geometry.md) | Ticket fan spacing and orientation follow measured geometry | 3 |
| [0270](0270-package-compression-and-number-movement-preserve-the-narrative.md) | Package compression and number movement preserve the narrative | 3 |
| [0271](0271-ticket-landing-and-training-claims-use-the-wraparound-safe-row-clock.md) | Ticket landing and training claims use the wraparound-safe row clock | 2 |
| [0272](0272-dynamic-card-stroke-and-filter-use-custom-properties.md) | Dynamic card stroke and filter use custom properties | 1 |
| [0273](0273-claim-visibility-and-evaluation-reset-are-deliberately-timed.md) | Claim visibility and evaluation reset are deliberately timed | 2 |
| [0274](0274-readout-wipes-finish-before-the-next-counter-change.md) | Readout wipes finish before the next counter change | 1 |
| [0275](0275-numeric-readout-layout-reserves-physical-card-boundaries.md) | Numeric readout layout reserves physical card boundaries | 2 |
| [0276](0276-closed-loop-timeline-is-a-single-director-table-with-two-explicit-clocks.md) | Closed-loop timeline is a single director table with two explicit clocks | 7 |
| [0277](0277-gate-fade-and-return-flip-timing-protect-readability-and-continuity.md) | Gate, fade, and return-flip timing protect readability and continuity | 3 |
| [0278](0278-notification-polling-shares-the-shell-cadence.md) | Notification polling shares the shell cadence | 1 |
| [0279](0279-unread-badge-shares-the-notifications-query-and-reads-the-server-total.md) | Unread badge shares the notifications query and reads the server total | 3 |
| [0280](0280-synthetic-phone-email-is-not-displayed-as-identity.md) | Synthetic phone email is not displayed as identity | 2 |
| [0281](0281-top-bar-responsive-controls-preserve-viewport-space-and-ios-focus-behavior.md) | Top-bar responsive controls preserve viewport space and iOS focus behavior | 5 |
| [0282](0282-state-vocabulary-is-domain-aware-and-test-guarded.md) | State vocabulary is domain-aware and test-guarded | 28 |
| [0283](0283-decorative-state-colors-use-theme-aware-solid-role-tokens.md) | Decorative state colors use theme-aware solid role tokens | 2 |
| [0284](0284-confirmation-tests-preserve-real-i18n-and-use-the-native-input-setter.md) | Confirmation tests preserve real i18n and use the native input setter | 4 |
| [0285](0285-confirmation-reset-is-tested-at-assignment-time-not-only-after-effects.md) | Confirmation reset is tested at assignment time, not only after effects | 3 |
| [0286](0286-irreversible-confirmation-copy-must-survive-translation-gaps.md) | Irreversible confirmation copy must survive translation gaps | 5 |
| [0287](0287-confirmation-risk-is-explicit-and-fails-closed.md) | Confirmation risk is explicit and fails closed | 8 |
| [0288](0288-token-and-form-state-reset-during-render-for-safe-reopening.md) | Token and form state reset during render for safe reopening | 7 |
| [0289](0289-native-button-semantics-define-keyboard-and-double-submit-safety.md) | Native button semantics define keyboard and double-submit safety | 5 |
| [0290](0290-menu-roots-and-trigger-use-avoid-nested-interactive-controls.md) | Menu roots and trigger use avoid nested interactive controls | 3 |
| [0291](0291-icon-only-buttons-must-expose-an-accessible-name.md) | Icon-only buttons must expose an accessible name | 1 |
| [0292](0292-input-descriptions-have-a-unique-stable-dom-association.md) | Input descriptions have a unique stable DOM association | 1 |
| [0293](0293-modal-layering-isolates-background-interaction-and-preserves-trigger-focus.md) | Modal layering isolates background interaction and preserves trigger focus | 4 |
| [0294](0294-modal-key-and-fallback-capture-work-through-react-transitions.md) | Modal key and fallback capture work through React transitions | 2 |
| [0295](0295-modal-committed-refs-prevent-the-opening-render-from-controlling-focus.md) | Modal committed refs prevent the opening render from controlling focus | 6 |
| [0296](0296-focus-restoration-prefers-the-opener-then-safe-document-candidates.md) | Focus restoration prefers the opener, then safe document candidates | 4 |
| [0297](0297-skeleton-rows-avoid-hidden-content-after-mui-hydration.md) | Skeleton rows avoid hidden content after MUI hydration | 1 |
| [0298](0298-toast-delay-is-bounded-by-dismissal-progress.md) | Toast delay is bounded by dismissal progress | 1 |
| [0299](0299-state-count-probes-pin-the-single-owner-and-complete-union-model.md) | State-count probes pin the single-owner and complete-union model | 28 |
| [0300](0300-polling-ownership-and-list-error-preservation-are-explicit-test-contracts.md) | Polling ownership and list-error preservation are explicit test contracts | 17 |
| [0301](0301-first-frame-list-counts-avoid-raw-token-flash-and-account-for-unknown-wire-states.md) | First-frame list counts avoid raw-token flash and account for unknown wire states | 7 |
| [0302](0302-announcement-administration-is-roster-gated-and-backend-enforced.md) | Announcement administration is roster-gated and backend-enforced | 5 |
| [0303](0303-api-key-creation-treats-plaintext-as-a-one-time-secret.md) | API key creation treats plaintext as a one-time secret | 14 |
| [0304](0304-audit-history-is-a-read-only-identity-scoped-keyset-walk.md) | Audit history is a read-only identity-scoped keyset walk | 51 |
| [0305](0305-billing-separates-tenant-quotes-from-the-operator-card-hour-ledger.md) | Billing separates tenant quotes from the operator card-hour ledger | 26 |
| [0306](0306-the-public-calculator-publishes-arithmetic-without-machine-or-capacity-claims.md) | The public calculator publishes arithmetic without machine or capacity claims | 75 |
| [0307](0307-contract-settlement-keeps-operator-authority-and-tenant-polling-distinct.md) | Contract settlement keeps operator authority and tenant polling distinct | 26 |
| [0308](0308-dashboard-cards-preserve-cache-freshness-without-fabricating-metrics.md) | Dashboard cards preserve cache freshness without fabricating metrics | 17 |
| [0309](0309-datasets-use-content-addressed-blobs-and-irreversible-soft-deletion.md) | Datasets use content-addressed blobs and irreversible soft deletion | 9 |
| [0310](0310-reserved-deployment-detail-preserves-lifecycle-and-money-semantics.md) | Reserved deployment detail preserves lifecycle and money semantics | 76 |
| [0311](0311-deployment-creation-deep-links-are-one-shot-verbs-on-the-real-list-route.md) | Deployment creation deep links are one-shot verbs on the real list route | 15 |
| [0312](0312-public-developer-docs-are-locale-correct-and-defensively-rendered.md) | Public developer docs are locale-correct and defensively rendered | 5 |
| [0313](0313-evaluation-exposes-one-charged-fee-and-qualified-paired-results.md) | Evaluation exposes one charged fee and qualified paired results | 35 |
| [0314](0314-landing-composition-has-one-section-model-and-safe-public-navigation.md) | Landing composition has one section model and safe public navigation | 34 |
| [0315](0315-landing-navigation-and-content-structure-are-machine-guarded.md) | Landing navigation and content structure are machine-guarded | 46 |
| [0316](0316-public-pricing-and-vocabulary-guards-prevent-claim-drift.md) | Public pricing and vocabulary guards prevent claim drift | 78 |
| [0317](0317-landing-serif-headings-are-limited-to-the-bundled-glyph-subset.md) | Landing serif headings are limited to the bundled glyph subset | 16 |
| [0318](0318-authentication-closure-and-attribution-preserve-backend-authority.md) | Authentication closure and attribution preserve backend authority | 11 |
| [0319](0319-model-deletion-is-final-while-adapter-lineage-follows-the-base.md) | Model deletion is final while adapter lineage follows the base | 38 |
| [0320](0320-the-model-list-keeps-import-as-its-only-creation-path.md) | The model list keeps import as its only creation path | 3 |
| [0321](0321-console-404-stays-inside-the-product-context.md) | Console 404 stays inside the product context | 1 |
| [0322](0322-notification-inbox-pages-belong-to-one-org-and-filter-walk.md) | Notification inbox pages belong to one org and filter walk | 52 |
| [0323](0323-observability-keeps-customer-copy-free-of-retired-machine-accounting.md) | Observability keeps customer copy free of retired machine accounting | 6 |
| [0324](0324-organization-member-controls-fail-closed-behind-a-ui-role-gate.md) | Organization member controls fail closed behind a UI role gate | 8 |
| [0325](0325-playground-resets-tenant-state-and-preserves-apg-tab-semantics.md) | Playground resets tenant state and preserves APG tab semantics | 19 |
| [0326](0326-projects-are-attribution-labels-with-backend-validated-delivery-references.md) | Projects are attribution labels with backend-validated delivery references | 19 |
| [0327](0327-training-resume-budget-and-recoverability-belong-to-the-wire.md) | Training resume budget and recoverability belong to the wire | 62 |
| [0328](0328-public-legal-pages-keep-localized-facts-and-shared-footer-identity.md) | Public legal pages keep localized facts and shared footer identity | 1 |
| [0329](0329-training-estimates-expose-job-price-with-honest-provenance.md) | Training estimates expose job price with honest provenance | 23 |
| [0330](0330-eval-charges-are-totals-only-and-partial-failures-remain-visible.md) | Eval charges are totals-only and partial failures remain visible | 5 |
| [0331](0331-collapsed-billing-detail-stays-mounted-so-its-queries-run.md) | Collapsed billing detail stays mounted so its queries run | 2 |
| [0332](0332-inference-lines-use-one-identity-guarded-keyset-walk.md) | Inference lines use one identity-guarded keyset walk | 36 |
| [0333](0333-partial-deployment-windows-understate-inference-line-sums.md) | Partial deployment windows understate inference line sums | 3 |
| [0334](0334-purchased-window-inference-usage-has-no-per-unit-charge.md) | Purchased-window inference usage has no per-unit charge | 2 |
| [0335](0335-stable-empty-constants-preserve-memoized-derivations.md) | Stable empty constants preserve memoized derivations | 3 |
| [0336](0336-invoice-v1-uses-manual-alipay-order-lookup.md) | Invoice v1 uses manual Alipay order lookup | 4 |
| [0337](0337-referral-rewards-follow-deposit-gated-grant-rules.md) | Referral rewards follow deposit-gated grant rules | 6 |
| [0338](0338-billing-usage-aggregates-expose-settled-money-only.md) | Billing usage aggregates expose settled money only | 4 |
| [0339](0339-prepaid-wallet-balance-is-a-hard-cap-with-separate-expiring-grants.md) | Prepaid wallet balance is a hard cap with separate expiring grants | 4 |
| [0340](0340-wallet-runway-uses-pooled-trailing-day-debit-burn.md) | Wallet runway uses pooled trailing-day debit burn | 6 |
| [0341](0341-top-up-deep-links-prefill-only-and-disclose-clamping.md) | Top-up deep links prefill only and disclose clamping | 17 |
| [0342](0342-checkout-navigation-accepts-only-safe-targets.md) | Checkout navigation accepts only safe targets | 4 |
| [0343](0343-balance-cache-and-no-row-wire-state-have-one-owner.md) | Balance cache and no-row wire state have one owner | 15 |
| [0344](0344-billing-ranges-commit-explicitly-and-stay-mount-stable.md) | Billing ranges commit explicitly and stay mount-stable | 6 |
| [0345](0345-invoice-validation-mirrors-backend-tax-rules.md) | Invoice validation mirrors backend tax rules | 1 |
| [0346](0346-tests-isolate-mounted-hooks-and-asynchronous-observers.md) | Tests isolate mounted hooks and asynchronous observers | 11 |
| [0347](0347-translation-test-doubles-preserve-resolved-key-semantics.md) | Translation test doubles preserve resolved-key semantics | 7 |
| [0348](0348-checkout-tests-prevent-jsdom-navigation.md) | Checkout tests prevent jsdom navigation | 3 |
| [0349](0349-reserved-deployments-expose-usage-promises-never-machines.md) | Reserved deployments expose usage promises, never machines | 95 |
| [0350](0350-reserved-refusals-are-authoritative-actionable-bodies.md) | Reserved refusals are authoritative actionable bodies | 41 |
| [0351](0351-startup-waits-report-measured-windows-without-invented-etas.md) | Startup waits report measured windows without invented ETAs | 5 |
| [0352](0352-reserved-purchase-uses-the-quote-handle-and-starts-deployment-once.md) | Reserved purchase uses the quote handle and starts deployment once | 31 |
| [0353](0353-deployment-price-preview-equals-the-four-tier-purchase-bill.md) | Deployment price preview equals the four-tier purchase bill | 4 |
| [0354](0354-optional-project-attribution-is-omitted-when-absent.md) | Optional project attribution is omitted when absent | 3 |
| [0355](0355-the-wizard-owns-steps-while-the-reserved-hook-owns-quote-lifecycle.md) | The wizard owns steps while the reserved hook owns quote lifecycle | 6 |
| [0356](0356-only-a-sellable-live-quote-unlocks-purchase.md) | Only a sellable live quote unlocks purchase | 5 |
| [0357](0357-deployment-errors-preserve-product-boundary-guidance.md) | Deployment errors preserve product-boundary guidance | 8 |
| [0358](0358-expert-and-guided-modes-share-one-reserved-step-model.md) | Expert and guided modes share one reserved step model | 2 |
| [0359](0359-deployment-filters-partition-states-and-keep-one-live-indicator.md) | Deployment filters partition states and keep one live indicator | 2 |
| [0360](0360-deployment-rows-preserve-package-window-and-metered-compatibility.md) | Deployment rows preserve package-window and metered compatibility | 1 |
| [0361](0361-deployment-counts-use-org-wide-probes-with-page-fallback.md) | Deployment counts use org-wide probes with page fallback | 12 |
| [0362](0362-org-scoping-is-injected-by-query-hooks.md) | Org scoping is injected by query hooks | 3 |
| [0363](0363-counterfactual-adoption-uses-raw-setters-and-batched-functional-updates.md) | Counterfactual adoption uses raw setters and batched functional updates | 3 |
| [0364](0364-a-quote-is-a-single-expiring-mutation.md) | A quote is a single expiring mutation | 3 |
| [0365](0365-unavailable-quote-tiers-fall-back-to-an-offered-window.md) | Unavailable quote tiers fall back to an offered window | 2 |
| [0366](0366-only-the-quote-for-the-current-declaration-remains-buyable.md) | Only the quote for the current declaration remains buyable | 3 |
| [0367](0367-revoking-a-gateway-key-clears-the-playground-copy.md) | Revoking a gateway key clears the Playground copy | 2 |
| [0368](0368-clipboard-feedback-follows-the-actual-copy-result.md) | Clipboard feedback follows the actual copy result | 2 |
| [0369](0369-gateway-key-shape-and-masking-do-not-assume-a-fixed-platform-prefix.md) | Gateway key shape and masking do not assume a fixed platform prefix | 11 |
| [0370](0370-dashboard-balance-and-paid-consumption-use-different-denominators.md) | Dashboard balance and paid consumption use different denominators | 11 |
| [0371](0371-dashboard-fetch-failures-remain-visible-when-lists-are-empty.md) | Dashboard fetch failures remain visible when lists are empty | 5 |
| [0372](0372-reserved-deployment-summaries-promise-purchase-not-machine-inventory.md) | Reserved deployment summaries promise purchase, not machine inventory | 3 |
| [0373](0373-workflow-readiness-depends-on-all-required-upstream-facts.md) | Workflow readiness depends on all required upstream facts | 5 |
| [0374](0374-dashboard-count-up-effects-live-inside-the-card-component.md) | Dashboard count-up effects live inside the card component | 3 |
| [0375](0375-deployment-failure-details-use-durable-platform-facts.md) | Deployment failure details use durable platform facts | 1 |
| [0376](0376-openapi-rendering-is-defensive-and-preserves-unknown-spec-data.md) | OpenAPI rendering is defensive and preserves unknown spec data | 3 |
| [0377](0377-evaluation-creation-uses-jsonl-datasets-and-the-backend-sample-limit-default.md) | Evaluation creation uses JSONL datasets and the backend sample-limit default | 3 |
| [0378](0378-evaluation-deep-links-only-advance-wizard-state.md) | Evaluation deep links only advance wizard state | 1 |
| [0379](0379-evaluation-judge-configuration-preserves-the-selected-scorer.md) | Evaluation judge configuration preserves the selected scorer | 1 |
| [0380](0380-optional-project-attribution-is-omitted-when-blank.md) | Optional project attribution is omitted when blank | 7 |
| [0381](0381-landing-use-case-rotation-is-deterministic-and-accessible.md) | Landing use-case rotation is deterministic and accessible | 8 |
| [0382](0382-landing-use-case-examples-avoid-invented-metrics.md) | Landing use-case examples avoid invented metrics | 1 |
| [0383](0383-landing-comparison-band-owns-responsive-reading-order.md) | Landing comparison band owns responsive reading order | 10 |
| [0384](0384-landing-reveal-animation-is-opt-in-and-reduced-motion-aware.md) | Landing reveal animation is opt-in and reduced-motion aware | 6 |
| [0385](0385-landing-scroll-progress-is-isolated-per-page-instance.md) | Landing scroll progress is isolated per page instance | 2 |
| [0386](0386-landing-section-rail-uses-one-shared-index-contract.md) | Landing section rail uses one shared index contract | 4 |
| [0387](0387-landing-header-clock-is-localized-for-the-active-locale.md) | Landing header clock is localized for the active locale | 2 |
| [0388](0388-landing-headings-allow-natural-chinese-line-wrapping.md) | Landing headings allow natural Chinese line wrapping | 1 |
| [0389](0389-landing-closing-is-an-unnumbered-signature-section.md) | Landing closing is an unnumbered signature section | 6 |
| [0390](0390-landing-closing-copy-avoids-unsupported-capacity-promises.md) | Landing closing copy avoids unsupported capacity promises | 8 |
| [0391](0391-landing-closing-typography-follows-the-single-h1-and-subset-constraints.md) | Landing closing typography follows the single-h1 and subset constraints | 13 |
| [0392](0392-landing-closing-layout-and-reveal-share-one-alignment-grid.md) | Landing closing layout and reveal share one alignment grid | 8 |
| [0393](0393-landing-comparison-axes-compare-operations-not-idle-utilization.md) | Landing comparison axes compare operations, not idle utilization | 9 |
| [0394](0394-landing-comparison-and-calculator-share-one-pricing-model.md) | Landing comparison and calculator share one pricing model | 10 |
| [0395](0395-landing-comparison-ratios-require-a-meaningful-cash-cost-baseline.md) | Landing comparison ratios require a meaningful cash-cost baseline | 4 |
| [0396](0396-landing-comparison-examples-declare-workload-and-self-host-input.md) | Landing comparison examples declare workload and self-host input | 8 |
| [0397](0397-landing-comparison-stays-a-teaser-with-no-calculator-scope-duplication.md) | Landing comparison stays a teaser with no calculator scope duplication | 3 |
| [0398](0398-landing-use-case-content-order-encodes-the-proof-sequence.md) | Landing use-case content order encodes the proof sequence | 7 |
| [0399](0399-landing-shared-typography-comes-from-the-loaded-subset-tokens.md) | Landing shared typography comes from the loaded subset tokens | 5 |
| [0400](0400-landing-section-indices-are-the-single-narrative-source-of-truth.md) | Landing section indices are the single narrative source of truth | 11 |
| [0401](0401-landing-hero-exposes-one-auth-aware-primary-action.md) | Landing hero exposes one auth-aware primary action | 6 |
| [0402](0402-landing-hero-crosshair-uses-direct-dom-updates.md) | Landing hero crosshair uses direct DOM updates | 1 |
| [0403](0403-landing-hero-prices-come-from-the-public-generated-rate-card.md) | Landing hero prices come from the public generated rate card | 3 |
| [0404](0404-landing-hero-layout-keeps-text-and-streaming-visualization-independent.md) | Landing hero layout keeps text and streaming visualization independent | 2 |
| [0405](0405-landing-hero-closed-loop-copy-remains-explicit-on-mobile.md) | Landing hero closed-loop copy remains explicit on mobile | 1 |
| [0406](0406-landing-hero-secondary-indicators-avoid-false-live-data-claims.md) | Landing hero secondary indicators avoid false live-data claims | 3 |
| [0407](0407-landing-mechanism-explains-the-reserved-access-model-without-invented-guarantees.md) | Landing mechanism explains the reserved-access model without invented guarantees | 10 |
| [0408](0408-landing-mechanism-uses-a-consistent-three-step-vocabulary.md) | Landing mechanism uses a consistent three-step vocabulary | 3 |
| [0409](0409-landing-mechanism-chain-layout-preserves-cascade-and-connection-order.md) | Landing mechanism chain layout preserves cascade and connection order | 2 |
| [0410](0410-public-landing-prices-describe-workload-not-machine-inventory.md) | Public landing prices describe workload, not machine inventory | 7 |
| [0411](0411-public-pricing-merges-adjacent-equal-price-model-sizes.md) | Public pricing merges adjacent equal-price model sizes | 4 |
| [0412](0412-public-pricing-tier-selector-is-single-choice-and-accessible.md) | Public pricing tier selector is single-choice and accessible | 6 |
| [0413](0413-public-pricing-assumptions-and-edition-claims-stay-explicit.md) | Public pricing assumptions and edition claims stay explicit | 12 |
| [0414](0414-missing-public-prices-use-quotation-fallback-and-accessible-transitions.md) | Missing public prices use quotation fallback and accessible transitions | 4 |
| [0415](0415-per-use-pricing-cards-expose-billing-shape-without-unimplemented-amounts.md) | Per-use pricing cards expose billing shape without unimplemented amounts | 2 |
| [0416](0416-public-pricing-visual-layout-keeps-model-groups-and-notes-scannable.md) | Public pricing visual layout keeps model groups and notes scannable | 3 |
| [0417](0417-public-pricing-terms-cta-and-referral-behavior-remain-honest.md) | Public pricing terms, CTA, and referral behavior remain honest | 4 |
| [0418](0418-landing-shared-cards-use-hover-as-progressive-enhancement.md) | Landing shared cards use hover as progressive enhancement | 1 |
| [0419](0419-signed-out-signup-attribution-is-recorded-once.md) | Signed-out signup attribution is recorded once | 3 |
| [0420](0420-landing-primary-cta-branches-on-authentication-and-registration-state.md) | Landing primary CTA branches on authentication and registration state | 4 |
| [0421](0421-landing-tier-controls-share-one-class-and-selection-contract.md) | Landing tier controls share one class and selection contract | 4 |
| [0422](0422-landing-navigation-links-share-one-styling-contract.md) | Landing navigation links share one styling contract | 3 |
| [0423](0423-landing-section-shells-own-labels-and-blueprint-decoration.md) | Landing section shells own labels and blueprint decoration | 5 |
| [0424](0424-calculator-entry-preserves-history-scroll-and-funnel-attribution-as-one-action.md) | Calculator entry preserves history, scroll, and funnel attribution as one action | 8 |
| [0425](0425-landing-sovereignty-order-supports-bounded-privacy-claims.md) | Landing sovereignty order supports bounded privacy claims | 7 |
| [0426](0426-sovereignty-paired-panels-clarify-the-privacy-boundary.md) | Sovereignty paired panels clarify the privacy boundary | 2 |
| [0427](0427-adapter-upload-progress-remains-visible-during-synchronous-setup.md) | Adapter upload progress remains visible during synchronous setup | 1 |
| [0428](0428-adapter-versions-inherit-base-detection-facts-with-provenance.md) | Adapter versions inherit base detection facts with provenance | 15 |
| [0429](0429-retrieval-filenames-and-downloads-follow-presigned-blob-semantics.md) | Retrieval filenames and downloads follow presigned Blob semantics | 3 |
| [0430](0430-retrieval-dialog-fetch-and-download-lifetimes-are-bounded.md) | Retrieval dialog fetch and download lifetimes are bounded | 5 |
| [0431](0431-version-cards-preserve-domain-labels-across-responsive-layouts.md) | Version cards preserve domain labels across responsive layouts | 5 |
| [0432](0432-hub-availability-means-deployable-and-retrievable-weights.md) | Hub availability means deployable and retrievable weights | 2 |
| [0433](0433-detection-timestamps-render-as-local-calendar-days.md) | Detection timestamps render as local calendar days | 6 |
| [0434](0434-observability-inspection-exposes-purchase-facts-not-hidden-machine-details.md) | Observability inspection exposes purchase facts, not hidden machine details | 3 |
| [0435](0435-playground-mobile-controls-reopen-after-deployment-fetch-failure.md) | Playground mobile controls reopen after deployment-fetch failure | 7 |
| [0436](0436-playground-run-gating-prevents-known-invalid-requests.md) | Playground run gating prevents known-invalid requests | 2 |
| [0437](0437-playground-advanced-preferences-use-best-effort-browser-storage.md) | Playground advanced preferences use best-effort browser storage | 2 |
| [0438](0438-playground-keys-ui-shares-one-organization-scoped-component.md) | Playground keys UI shares one organization-scoped component | 1 |
| [0439](0439-playground-output-preserves-empty-and-long-raw-states.md) | Playground output preserves empty and long raw states | 3 |
| [0440](0440-cold-start-feedback-has-one-countdown-owner.md) | Cold-start feedback has one countdown owner | 1 |
| [0441](0441-playground-errors-use-one-raw-code-taxonomy.md) | Playground errors use one raw-code taxonomy | 21 |
| [0442](0442-playground-mock-key-construction-stays-injectable.md) | Playground mock key construction stays injectable | 1 |
| [0443](0443-tenant-switches-cancel-saved-key-timers-and-active-inference.md) | Tenant switches cancel saved-key timers and active inference | 4 |
| [0444](0444-playground-auto-follow-jumps-instantly-under-reduced-motion.md) | Playground auto-follow jumps instantly under reduced motion | 2 |
| [0445](0445-inference-request-policy-owns-cold-start-and-one-retry-semantics.md) | Inference request policy owns cold-start and one-retry semantics | 8 |
| [0446](0446-mock-inference-401-recovery-replaces-stale-demo-keys-only.md) | Mock inference 401 recovery replaces stale demo keys only | 2 |
| [0447](0447-inference-sse-preserves-named-frames-and-skips-non-delta-json.md) | Inference SSE preserves named frames and skips non-delta JSON | 5 |
| [0448](0448-project-usage-reconciles-allocation-and-actual-consumption.md) | Project usage reconciles allocation and actual consumption | 1 |
| [0449](0449-training-error-hints-use-the-shared-backend-taxonomy.md) | Training error hints use the shared backend taxonomy | 2 |
| [0450](0450-training-wizard-blocks-advancement-until-required-choices-are-valid.md) | Training wizard blocks advancement until required choices are valid | 2 |
| [0451](0451-training-submission-and-summaries-never-name-machine-type-or-count.md) | Training submission and summaries never name machine type or count | 9 |
| [0452](0452-training-form-and-mutation-state-have-separate-owners.md) | Training form and mutation state have separate owners | 7 |
| [0453](0453-training-errors-are-isolated-per-surface.md) | Training errors are isolated per surface | 19 |
| [0454](0454-training-failures-are-classified-from-raw-backend-fields.md) | Training failures are classified from raw backend fields | 7 |
| [0455](0455-training-resume-verdicts-have-distinct-meanings.md) | Training resume verdicts have distinct meanings | 24 |
| [0456](0456-training-mutations-invalidate-the-full-domain-prefix-query-family.md) | Training mutations invalidate the full domain-prefix query family | 2 |
| [0457](0457-advanced-training-controls-stay-outside-the-step-accordion.md) | Advanced training controls stay outside the step accordion | 1 |
| [0458](0458-training-list-wording-and-prices-follow-domain-state.md) | Training list wording and prices follow domain state | 1 |
| [0459](0459-training-admission-supports-lora-qlora-and-measured-bases-up-to-16b.md) | Training admission supports LoRA/QLoRA and measured bases up to 16B | 14 |
| [0460](0460-training-memoized-empty-collections-use-stable-module-identities.md) | Training memoized empty collections use stable module identities | 2 |
| [0461](0461-training-list-state-probes-preserve-explicit-empty-and-error-states.md) | Training list state probes preserve explicit empty and error states | 4 |
| [0462](0462-training-query-key-hierarchy-supports-scoped-list-invalidation.md) | Training query-key hierarchy supports scoped list invalidation | 2 |
| [0463](0463-training-dataset-deep-links-only-move-the-form-forward.md) | Training dataset deep links only move the form forward | 1 |
| [0464](0464-standard-envelope-peeling-and-endpoint-payload-wrappers.md) | Standard envelope peeling and endpoint payload wrappers | 28 |
| [0465](0465-organization-identifier-shape-and-guard-ordering.md) | Organization identifier shape and guard ordering | 47 |
| [0466](0466-referral-binding-and-delayed-reward-facts.md) | Referral binding and delayed reward facts | 26 |
| [0467](0467-notification-badge-counts-and-action-links.md) | Notification badge counts and action links | 10 |
| [0468](0468-audit-ledger-pagination-row-families-and-identifiers.md) | Audit ledger pagination row families and identifiers | 29 |
| [0469](0469-authentication-api-key-and-gateway-wire-contracts.md) | Authentication API key and gateway wire contracts | 22 |
| [0470](0470-operator-roster-and-non-operator-test-sessions.md) | Operator roster and non-operator test sessions | 9 |
| [0471](0471-announcement-visibility-projection-and-operator-boundary.md) | Announcement visibility projection and operator boundary | 12 |
| [0472](0472-mock-middleware-routing-session-gate-and-direct-test-dispatch.md) | Mock middleware routing session gate and direct test dispatch | 47 |
| [0473](0473-tenant-facing-machine-data-confidentiality.md) | Tenant-facing machine-data confidentiality | 43 |
| [0474](0474-evaluation-products-reports-and-accrued-charges.md) | Evaluation products reports and accrued charges | 34 |
| [0475](0475-deployment-lifecycle-outbox-events-and-demo-timing.md) | Deployment lifecycle outbox events and demo timing | 35 |
| [0476](0476-cold-start-estimate-branches-and-warming-visibility.md) | Cold-start estimate branches and warming visibility | 16 |
| [0477](0477-registry-deletion-deduplication-hub-import-and-adapter-inheritance.md) | Registry deletion deduplication hub import and adapter inheritance | 55 |
| [0478](0478-reserved-quote-promise-purchase-replay-and-renewal.md) | Reserved quote promise purchase replay and renewal | 65 |
| [0479](0479-reserved-speech-declaration-arm.md) | Reserved speech declaration arm | 26 |
| [0480](0480-training-allow-list-projection-and-resume-verdicts.md) | Training allow-list projection and resume verdicts | 20 |
| [0481](0481-billing-invoices-trades-and-contract-settlement.md) | Billing invoices trades and contract settlement | 50 |
| [0482](0482-project-attribution-and-delivery-manifests.md) | Project attribution and delivery manifests | 15 |
| [0483](0483-seed-orchestration-and-phone-only-demo-identity.md) | Seed orchestration and phone-only demo identity | 16 |
| [0484](0484-supplemental-seed-constraints-omitted-by-the-ast-inventory.md) | Supplemental seed constraints omitted by the AST inventory | 2 |
| [0485](0485-referral-binding-is-an-idempotent-non-monetary-acquisition-decision.md) | Referral binding is an idempotent non-monetary acquisition decision | 13 |
| [0486](0486-announcements-are-platform-level-and-operator-mutations-are-roster-gated.md) | Announcements are platform-level and operator mutations are roster-gated | 12 |
| [0487](0487-announcement-action-urls-duplicate-the-console-safe-path-whitelist.md) | Announcement action URLs duplicate the console safe-path whitelist | 1 |
| [0488](0488-announcement-live-windows-and-patch-field-presence-are-wire-contracts.md) | Announcement live windows and PATCH field presence are wire contracts | 6 |
| [0489](0489-audit-reads-are-member-visible-read-only-filtered-and-keyset-paginated.md) | Audit reads are member-visible, read-only, filtered, and keyset-paginated | 18 |
| [0490](0490-audit-date-time-filters-compare-instants-rather-than-text.md) | Audit date-time filters compare instants rather than text | 3 |
| [0491](0491-phone-authentication-normalizes-and-consumes-otps-with-replay-safe-semantics.md) | Phone authentication normalizes and consumes OTPs with replay-safe semantics | 11 |
| [0492](0492-auth-system-probes-registration-and-refresh-preserve-their-distinct-wire-contracts.md) | Auth system probes, registration, and refresh preserve their distinct wire contracts | 6 |
| [0493](0493-api-key-wire-shapes-and-default-scopes-match-production-compatibility.md) | API-key wire shapes and default scopes match production compatibility | 16 |
| [0494](0494-notification-inbox-identity-pagination-badges-and-no-leak-reads-are-fixed.md) | Notification inbox identity, pagination, badges, and no-leak reads are fixed | 10 |
| [0495](0495-organization-member-routes-distinguish-caller-membership-from-target-membership.md) | Organization member routes distinguish caller membership from target membership | 14 |
| [0496](0496-gateway-authentication-scope-refusal-and-error-envelopes-are-distinct.md) | Gateway authentication, scope refusal, and error envelopes are distinct | 12 |
| [0497](0497-gateway-mock-text-demo-failures-cold-starts-and-anthropic-streams-preserve-exercisable-b.md) | Gateway mock text, demo failures, cold starts, and Anthropic streams preserve exercisable behavior | 9 |
| [0498](0498-tenant-billing-projections-publish-money-and-customer-counts-not-machine-economics.md) | Tenant billing projections publish money and customer counts, not machine economics | 14 |
| [0499](0499-inference-billing-lines-use-snapshot-bound-keyset-pagination.md) | Inference billing lines use snapshot-bound keyset pagination | 5 |
| [0500](0500-evaluation-billing-exposes-completed-and-partially-charged-failed-runs.md) | Evaluation billing exposes completed and partially charged failed runs | 7 |
| [0501](0501-training-estimation-uses-a-bounded-mock-machine-heuristic-behind-a-price-only-wire.md) | Training estimation uses a bounded mock machine heuristic behind a price-only wire | 2 |
| [0502](0502-mock-checkout-settlement-is-immediate-idempotent-and-returns-to-safe-relative-urls.md) | Mock checkout settlement is immediate, idempotent, and returns to safe relative URLs | 25 |
| [0503](0503-invoice-requests-are-tenant-safe-schema-driven-and-idempotent-by-trade.md) | Invoice requests are tenant-safe, schema-driven, and idempotent by trade | 10 |
| [0504](0504-contract-overdue-state-is-derived-and-tenant-confirmation-routes-stay-absent.md) | Contract overdue state is derived and tenant confirmation routes stay absent | 9 |
| [0505](0505-grant-credit-remains-separate-from-paid-balance-and-has-no-expiry-field.md) | Grant credit remains separate from paid balance and has no expiry field | 3 |
| [0506](0506-dataset-project-attribution-uses-the-shared-active-project-gate.md) | Dataset project attribution uses the shared active-project gate | 1 |
| [0507](0507-evaluation-tenant-views-expose-scores-and-charges-while-hiding-machine-and-cost-basis.md) | Evaluation tenant views expose scores and charges while hiding machine and cost basis | 17 |
| [0508](0508-evaluation-mode-scorer-errors-export-and-project-attribution-are-explicit-contracts.md) | Evaluation mode, scorer errors, export, and project attribution are explicit contracts | 10 |
| [0509](0509-metered-usage-wire-values-are-settled-money-plus-customer-owned-counts.md) | Metered usage wire values are settled money plus customer-owned counts | 12 |
| [0510](0510-observability-preserves-the-full-usage-envelope-and-names-no-training-machine.md) | Observability preserves the full usage envelope and names no training machine | 6 |
| [0511](0511-project-usage-is-a-lazily-materialized-idempotent-settlement-ledger-rollup.md) | Project usage is a lazily materialized, idempotent settlement-ledger rollup | 20 |
| [0512](0512-project-charge-line-refs-and-white-label-exports-preserve-tenant-boundaries.md) | Project charge-line refs and white-label exports preserve tenant boundaries | 11 |
| [0513](0513-training-tenant-projections-are-explicit-allow-lists-with-derived-resume-budget.md) | Training tenant projections are explicit allow-lists with derived resume budget | 15 |
| [0514](0514-training-machine-selection-is-an-internal-mock-approximation.md) | Training machine selection is an internal mock approximation | 3 |
| [0515](0515-training-creation-enforces-method-base-project-and-upstream-constraints.md) | Training creation enforces method, base, project, and upstream constraints | 11 |
| [0516](0516-training-limits-report-platform-concurrency-and-active-jobs-only.md) | Training limits report platform concurrency and active jobs only | 4 |
| [0517](0517-training-detail-keeps-viewer-only-progress-siblings-outside-the-exact-job-projection.md) | Training detail keeps viewer-only progress siblings outside the exact job projection | 6 |
| [0518](0518-training-resume-requires-a-saved-checkpoint-before-restarting.md) | Training resume requires a saved checkpoint before restarting | 4 |
| [0519](0519-artifact-single-shot-and-multipart-uploads-preserve-backend-wire-behavior.md) | Artifact single-shot and multipart uploads preserve backend wire behavior | 16 |
| [0520](0520-artifact-manifest-retrieval-is-content-addressed-and-backfills-blob-urls.md) | Artifact manifest retrieval is content-addressed and backfills blob URLs | 6 |
| [0521](0521-deployment-domains-state-values-and-tenant-promises-stay-runtime-decoupled.md) | Deployment domains, state values, and tenant promises stay runtime-decoupled | 12 |
| [0522](0522-gpu-catalog-is-an-operator-compatibility-surface-not-a-tenant-selector.md) | GPU catalog is an operator compatibility surface, not a tenant selector | 11 |
| [0523](0523-deployment-list-validation-metered-eligibility-and-create-authorization-match-the-backen.md) | Deployment list validation, metered eligibility, and create authorization match the backend | 12 |
| [0524](0524-deployment-creation-accepts-the-wizard-shape-while-preserving-billing-and-event-contract.md) | Deployment creation accepts the wizard shape while preserving billing and event contracts | 9 |
| [0525](0525-reserved-route-ordering-and-durable-deployment-failure-facts-are-intentional.md) | Reserved route ordering and durable deployment failure facts are intentional | 13 |
| [0526](0526-hub-import-accepts-modelscope-identifiers-and-simulates-pending-metadata-verification.md) | Hub import accepts ModelScope identifiers and simulates pending metadata verification | 5 |
| [0527](0527-model-reads-preserve-soft-deleted-visibility-while-writes-hide-deleted-rows.md) | Model reads preserve soft-deleted visibility while writes hide deleted rows | 11 |
| [0528](0528-list-versions-is-a-frontend-only-mock-surface-with-soft-delete-read-parity.md) | List-versions is a frontend-only mock surface with soft-delete read parity | 8 |
| [0529](0529-version-registration-is-lora-adapter-only-and-inherits-base-detection-facts.md) | Version registration is LoRA-adapter-only and inherits base detection facts | 19 |
| [0530](0530-reserved-quotes-accept-requirements-return-verdicts-and-bind-the-declaration-to-the-vers.md) | Reserved quotes accept requirements, return verdicts, and bind the declaration to the version arm | 23 |
| [0531](0531-sellable-reserved-quotes-publish-rounded-rungs-full-echoes-tiers-and-startup-evidence.md) | Sellable reserved quotes publish rounded rungs, full echoes, tiers, and startup evidence | 11 |
| [0532](0532-reserved-purchase-handles-are-opaque-tenant-safe-replay-safe-and-drift-safe.md) | Reserved purchase handles are opaque, tenant-safe, replay-safe, and drift-safe | 9 |
| [0533](0533-reserved-purchase-debits-strictly-before-creation-and-starts-provisioning-immediately.md) | Reserved purchase debits strictly before creation and starts provisioning immediately | 15 |
| [0534](0534-reserved-pricing-has-one-owner-and-production-shaped-ladders-and-duration-economics.md) | Reserved pricing has one owner and production-shaped ladders and duration economics | 13 |
| [0535](0535-reserved-startup-estimates-refusal-vocabulary-and-counterfactuals-are-wire-contracts.md) | Reserved startup estimates, refusal vocabulary, and counterfactuals are wire contracts | 20 |
| [0536](0536-reserved-wallet-debit-is-strict-idempotent-attributable-and-refuses-missing-balances.md) | Reserved wallet debit is strict, idempotent, attributable, and refuses missing balances | 5 |
| [0537](0537-reserved-options-are-a-coupled-menu-matrix-not-independent-selector-lists.md) | Reserved options are a coupled menu matrix, not independent selector lists | 18 |
| [0538](0538-unmeasured-reserved-menus-return-a-platform-refusal-packet-and-arm-correct-easiest-decla.md) | Unmeasured reserved menus return a platform refusal packet and arm-correct easiest declaration | 13 |
| [0539](0539-reserved-renewal-uses-expectedreserveduntil-as-cas-and-idempotency-base.md) | Reserved renewal uses expectedReservedUntil as CAS and idempotency base | 17 |
| [0540](0540-serverless-estimate-and-create-preserve-mapped-200-verdicts-and-operator-gating.md) | Serverless estimate and create preserve mapped 200 verdicts and operator gating | 19 |
| [0541](0541-cold-start-estimates-duplicate-state-gates-deliberately-and-recompute-ready-time-at-read.md) | Cold-start estimates duplicate state gates deliberately and recompute ready time at read | 7 |
| [0542](0542-organization-guards-enforce-session-shape-membership-and-resource-isolation-in-order.md) | Organization guards enforce session, shape, membership, and resource isolation in order | 36 |
| [0543](0543-cross-org-not-found-and-active-project-attribution-share-one-contract.md) | Cross-org not-found and active-project attribution share one contract | 2 |
| [0544](0544-mock-planning-and-serverless-estimation-expose-only-the-facts-their-routes-consume.md) | Mock planning and serverless estimation expose only the facts their routes consume | 4 |
| [0545](0545-tenant-deployment-projection-publishes-the-promise-never-fulfillment-hardware.md) | Tenant deployment projection publishes the promise, never fulfillment hardware | 1 |
| [0546](0546-fallback-detection-budgets-fp16-weights-plus-activation-headroom.md) | Fallback detection budgets FP16 weights plus activation headroom | 1 |
| [0547](0547-refused-training-estimate-carries-no-price.md) | A refused training estimate carries no price | — |
| [0548](0548-canonical-agent-context-is-budgeted-in-ci.md) | Canonical agent context is budgeted in CI | — |
| [0549](0549-documentation-is-governed-by-scope-freshness-and-budget-guards.md) | Documentation is governed by scope, freshness, and budget guards | — |
