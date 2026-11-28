// The wire contract — the console's declared WRAPPER for every route the
// backend's openapi.yaml gives a 200 schema for, checked against that schema.
// The reserved surface (ADR-0052/0084: quote, menu, purchase, renew, price
// table) and the sizing pair (serverless estimate + paid serverless deploy)
// are asserted here too — the quote per VERDICT, its 200 schema being a
// `sellable`-discriminated union.
//
// WHY THIS FILE EXISTS
// apiFetch peels the {success,data}/{data} envelope and hands the resource
// layer the payload UNDER it (src/lib/transport.ts). Every fetcher used to
// declare that layer as a hand-written literal AT THE CALL SITE — an
// unchecked assertion. Nothing compared it with the backend's contract, so a
// backend rename of a wrapper key (versions → items) left tsc silent, the
// runtime value undefined, and the page read a missing field as if it were
// data. The resource modules now declare their wrappers as named types, and
// the assertions below compare those key sets with the spec's — so the rename
// breaks the BUILD, at a line that names the route.
//
// HOW TO READ A FAILURE
//   'console-only keys' → the console digs a key the spec does not have: the
//     backend renamed it, or the console invented it. The SPEC is the source
//     of truth — fix the console (and the mock, which must mirror it).
//   'spec-only keys' → the spec grew a key the console does not dig. That is
//     legal (an additive field), so assert the SUBSET form instead.
//
// The routes with no 200 SCHEMA to compare against are absent here — the
// @saaskit framework routes (/orgs/* with its /members, /api-keys): the spec
// DESCRIBES those responses but publishes no schema for them, so there is no
// key set to check.
//
// The spec types below come from src/types/openapi.d.ts, which
// `pnpm sync:openapi` regenerates from the backend's docs/openapi.yaml.
import type { paths } from './openapi'
import type { DeploymentFailure } from '@/types/api'
import type {
  ModelListPage,
  ModelDetailWire,
  ModelVersionsWire,
  ModelVersionWire,
  ModelDeletedWire,
} from '@/lib/resources/models'
import type {
  DeploymentListPage,
  DeploymentDetailWire,
  DeploymentDeletedWire,
  MeteredEligibilityWire,
} from '@/lib/resources/deployments'
import type {
  TrainingJobListPage,
  TrainingJobDetail,
  TrainingJobCreateWire,
  TrainingLimitsWire,
} from '@/lib/resources/training'
import type { EvalRunListPage, RunResponse, EvalRunCreateWire } from '@/lib/resources/evals'
import type { DatasetListPage, DatasetCreateWire, DatasetDeletedWire } from '@/lib/resources/datasets'
import type {
  ProjectsListWire,
  ProjectDetailWire,
  ProjectUsageWire,
  ProjectSpendLinesWire,
  DeliveriesWire,
  DeliveryCreateWire,
} from '@/lib/resources/projects'
import type {
  OrdersWire,
  OrderWire,
  OrderCheckoutWire,
  BalanceWire,
  BalanceEntriesWire,
} from '@/lib/resources/contracts'
import type {
  BillingUsageResponse,
  EvalChargesWire,
  WalletTopupWire,
} from '@/lib/resources/billing'
import type { InvoicesWire, InvoiceRequestWire } from '@/lib/resources/invoices'
import type {
  ObservabilityUsage,
  ObservabilityDeploymentWire,
  ObservabilityTrainingWire,
} from '@/lib/resources/observability'
import type {
  InboxPage,
  NotificationReadWire,
  NotificationsReadAllWire,
  NotificationArchiveWire,
} from '@/lib/resources/notifications'
import type {
  PublicAnnouncementsWire,
  AdminAnnouncementsWire,
  AnnouncementEntryWire,
  AnnouncementDeleteWire,
} from '@/lib/resources/announcements'
import type {
  InitUploadWire,
  MultipartInit,
  MultipartSignPartsWire,
  MultipartListPartsWire,
  MultipartCompleteWire,
  MultipartAbortWire,
} from '@/lib/resources/artifacts'
import type { AuditPage } from '@/lib/resources/audit'
import type {
  ReservedEndpointPurchase,
  ReservedMenu,
  ReservedPriceTable,
  ReservedSellableQuote,
  ReservedUnsellableQuote,
} from '@/lib/resources/reservedEndpoints'
import type { ServerlessDeployResponse, ServerlessEstimate } from '@/lib/resources/sizing'

// ── the assertion machinery ────────────────────────────────────────────────

type Keys<T> = Extract<keyof T, string>

/**
 * The console's key set must EQUAL the spec's. A wrapper the console digs
 * and a wrapper the spec publishes name the same things.
 */
type ExactKeys<Console, Spec> = [Exclude<Keys<Console>, Keys<Spec>>] extends [never]
  ? [Exclude<Keys<Spec>, Keys<Console>>] extends [never]
    ? true
    : { 'spec-only keys (the console does not dig them — use SubsetKeys instead)': Exclude<Keys<Spec>, Keys<Console>> }
  : { 'console-only keys (NOT in the spec — a renamed or invented key)': Exclude<Keys<Console>, Keys<Spec>> }

/**
 * The console's key set must be a SUBSET of the spec's. Used where the
 * console deliberately ignores wire fields — e.g. GET /balances carries
 * `receivableCents`, a retired debt concept no UI may be built on.
 */
type SubsetKeys<Console, Spec> = [Exclude<Keys<Console>, Keys<Spec>>] extends [never]
  ? true
  : { 'console-only keys (NOT in the spec — a renamed or invented key)': Exclude<Keys<Console>, Keys<Spec>> }

/**
 * The key the console digs must exist on the wire. For the two routes whose
 * answer is tolerated BARE (the console reads `.estimate` and falls back to
 * the whole body), the wrapper is a union the key set cannot express.
 */
type DigsKey<Spec, Key extends string> = Key extends Keys<Spec>
  ? true
  : { 'the dug key is not on the wire': Key }

type Assert<T extends true> = T

// ── the spec's shapes (read off the generated contract) ─────────────────────

type SpecModelsList = paths['/api/models']['get']['responses'][200]['content']['application/json']
type SpecModelDetail = paths['/api/models/{modelId}']['get']['responses'][200]['content']['application/json']
type SpecModelDelete = paths['/api/models/{modelId}']['delete']['responses'][200]['content']['application/json']
type SpecModelVersions = paths['/api/models/{modelId}/versions']['get']['responses'][200]['content']['application/json']
type SpecModelVersion = paths['/api/models/{modelId}/versions/{versionId}']['get']['responses'][200]['content']['application/json']
type SpecModelVersionCreate = paths['/api/models/{modelId}/versions']['post']['responses'][200]['content']['application/json']

type SpecDeploymentsList = paths['/api/deployments']['get']['responses'][200]['content']['application/json']
type SpecDeploymentDetail = paths['/api/deployments/{deploymentId}']['get']['responses'][200]['content']['application/json']
type SpecDeploymentPatch = paths['/api/deployments/{deploymentId}']['patch']['responses'][200]['content']['application/json']
type SpecDeploymentDelete = paths['/api/deployments/{deploymentId}']['delete']['responses'][200]['content']['application/json']
type SpecDeploymentFailure =
  paths['/api/deployments/{deploymentId}/failure']['get']['responses'][200]['content']['application/json']
type SpecMeteredEligibility = paths['/api/deployments/metered-eligibility']['get']['responses'][200]['content']['application/json']

// reserved — the prepaid endpoint surface (ADR-0041 Track B; the quote path is
// ADR-0052, the speech arm ADR-0084).
type SpecReservedQuote = paths['/api/deployments/reserved/quote']['post']['responses'][200]['content']['application/json']
type SpecReservedOptions = paths['/api/deployments/reserved/options']['get']['responses'][200]['content']['application/json']
type SpecReservedPurchase = paths['/api/deployments/reserved']['post']['responses'][200]['content']['application/json']
type SpecReservedRenew = paths['/api/deployments/{deploymentId}/renew']['post']['responses'][200]['content']['application/json']
type SpecReservedPriceTable = paths['/api/deployments/{deploymentId}/reserved-price']['get']['responses'][200]['content']['application/json']
// The quote's 200 schema is a FOUR-way union (two verdicts × two arms)
// discriminated on `sellable`; the generated literals (`sellable: true` /
// `sellable: false`) let Extract split the verdicts apart.
type SpecQuoteSellable = Extract<SpecReservedQuote, { sellable: true }>
type SpecQuoteUnsellable = Extract<SpecReservedQuote, { sellable: false }>

type SpecTrainingJobs = paths['/api/training/jobs']['get']['responses'][200]['content']['application/json']
type SpecTrainingJobDetail = paths['/api/training/jobs/{jobId}']['get']['responses'][200]['content']['application/json']
type SpecTrainingJobCreate = paths['/api/training/jobs']['post']['responses'][200]['content']['application/json']
type SpecTrainingLimits = paths['/api/training/limits']['get']['responses'][200]['content']['application/json']

type SpecEvalRuns = paths['/api/eval/runs']['get']['responses'][200]['content']['application/json']
type SpecEvalRunDetail = paths['/api/eval/runs/{runId}']['get']['responses'][200]['content']['application/json']
type SpecEvalRunCreate = paths['/api/eval/runs']['post']['responses'][200]['content']['application/json']

type SpecDatasets = paths['/api/datasets']['get']['responses'][200]['content']['application/json']
type SpecDatasetCreate = paths['/api/datasets']['post']['responses'][201]['content']['application/json']
type SpecDatasetDelete = paths['/api/datasets/{datasetId}']['delete']['responses'][200]['content']['application/json']

type SpecProjects = paths['/api/projects']['get']['responses'][200]['content']['application/json']
type SpecProjectDetail = paths['/api/projects/{projectId}']['get']['responses'][200]['content']['application/json']
type SpecProjectCreate = paths['/api/projects']['post']['responses'][201]['content']['application/json']
type SpecProjectPatch = paths['/api/projects/{projectId}']['patch']['responses'][200]['content']['application/json']
type SpecProjectUsage = paths['/api/projects/{projectId}/usage']['get']['responses'][200]['content']['application/json']
type SpecProjectSpendLines = paths['/api/projects/{projectId}/usage/lines']['get']['responses'][200]['content']['application/json']
type SpecDeliveries = paths['/api/projects/{projectId}/deliveries']['get']['responses'][200]['content']['application/json']
type SpecDeliveryCreate = paths['/api/projects/{projectId}/deliveries']['post']['responses'][201]['content']['application/json']

type SpecOrders = paths['/api/orders']['get']['responses'][200]['content']['application/json']
type SpecOrderCreate = paths['/api/orders']['post']['responses'][201]['content']['application/json']
type SpecOrderCancel = paths['/api/orders/{orderId}/cancel']['post']['responses'][200]['content']['application/json']
type SpecOrderCheckout = paths['/api/billing/order-checkout']['post']['responses'][201]['content']['application/json']
type SpecBalances = paths['/api/balances']['get']['responses'][200]['content']['application/json']
type SpecBalanceEntries = paths['/api/balances/{balanceId}/entries']['get']['responses'][200]['content']['application/json']

type SpecStorageUsage = paths['/api/billing/storage/usage']['get']['responses'][200]['content']['application/json']
type SpecEvalCharges = paths['/api/billing/eval/charges']['get']['responses'][200]['content']['application/json']
type SpecTrainingEstimate = paths['/api/billing/training/estimate']['post']['responses'][200]['content']['application/json']
type SpecTopup = paths['/api/billing/topup']['post']['responses'][201]['content']['application/json']
type SpecInvoiceRequests = paths['/api/billing/invoice-requests']['get']['responses'][200]['content']['application/json']
type SpecInvoiceRequestCreate = paths['/api/billing/invoice-requests']['post']['responses'][200]['content']['application/json']

type SpecObservabilityUsage = paths['/api/observability/usage']['get']['responses'][200]['content']['application/json']
type SpecObservabilityDeployment = paths['/api/observability/deployments/{deploymentId}']['get']['responses'][200]['content']['application/json']
type SpecObservabilityTraining = paths['/api/observability/training/{jobId}']['get']['responses'][200]['content']['application/json']

type SpecAuditEntries = paths['/api/audit/entries']['get']['responses'][200]['content']['application/json']

type SpecServerlessEstimate = paths['/api/sizing/serverless-estimate']['post']['responses'][200]['content']['application/json']
// The free estimate's answer carries an OPTIONAL `estimate` (the console
// tolerates a bare estimate too — see the DigsKey block); the DIGGED payload
// is the spec's ServerlessEstimate schema. The paid deploy answers the same
// fields FLAT + deploymentId (the spec's allOf → an intersection here).
type SpecServerlessEstimatePayload = NonNullable<SpecServerlessEstimate['estimate']>
type SpecServerlessDeploy = paths['/api/deployments/serverless']['post']['responses'][200]['content']['application/json']

// The notifications routes answer the SaasKit envelope — apiFetch peels it and
// the console sees the `data` payload, so the spec side is the `data` object.
type SpecInbox = paths['/api/notifications/inbox']['get']['responses'][200]['content']['application/json']['data']
type SpecNotificationRead = paths['/api/notifications/inbox/{notificationId}/read']['post']['responses'][200]['content']['application/json']['data']
type SpecNotificationsReadAll = paths['/api/notifications/inbox/read-all']['post']['responses'][200]['content']['application/json']['data']
type SpecNotificationArchive = paths['/api/notifications/inbox/{notificationId}/archive']['post']['responses'][200]['content']['application/json']['data']

type SpecPublicAnnouncements = paths['/api/announcements']['get']['responses'][200]['content']['application/json']
type SpecAdminAnnouncements = paths['/api/admin/announcements']['get']['responses'][200]['content']['application/json']
type SpecAnnouncementCreate = paths['/api/admin/announcements']['post']['responses'][201]['content']['application/json']
type SpecAnnouncementUpdate = paths['/api/admin/announcements/{announcementId}']['patch']['responses'][200]['content']['application/json']
type SpecAnnouncementDelete = paths['/api/admin/announcements/{announcementId}']['delete']['responses'][200]['content']['application/json']

type SpecInitUpload = paths['/api/artifacts/blobs/init-upload']['post']['responses'][200]['content']['application/json']
type SpecMultipartInit = paths['/api/artifacts/blobs/multipart/init']['post']['responses'][200]['content']['application/json']
type SpecSignParts = paths['/api/artifacts/blobs/multipart/sign-parts']['post']['responses'][200]['content']['application/json']
type SpecListParts = paths['/api/artifacts/blobs/multipart/list-parts']['post']['responses'][200]['content']['application/json']
type SpecMultipartComplete = paths['/api/artifacts/blobs/multipart/complete']['post']['responses'][200]['content']['application/json']
type SpecMultipartAbort = paths['/api/artifacts/blobs/multipart/abort']['post']['responses'][200]['content']['application/json']

// ── the contract ───────────────────────────────────────────────────────────

// models
export type ModelsListContract = Assert<ExactKeys<ModelListPage, SpecModelsList>>
export type ModelDetailContract = Assert<ExactKeys<ModelDetailWire, SpecModelDetail>>
export type ModelVersionsContract = Assert<ExactKeys<ModelVersionsWire, SpecModelVersions>>
export type ModelVersionContract = Assert<ExactKeys<ModelVersionWire, SpecModelVersion>>
export type ModelVersionCreateContract = Assert<ExactKeys<ModelVersionWire, SpecModelVersionCreate>>
export type ModelDeleteContract = Assert<ExactKeys<ModelDeletedWire, SpecModelDelete>>

// deployments
export type DeploymentsListContract = Assert<ExactKeys<DeploymentListPage, SpecDeploymentsList>>
export type DeploymentDetailContract = Assert<ExactKeys<DeploymentDetailWire, SpecDeploymentDetail>>
export type DeploymentPatchContract = Assert<ExactKeys<DeploymentDetailWire, SpecDeploymentPatch>>
export type DeploymentDeleteContract = Assert<ExactKeys<DeploymentDeletedWire, SpecDeploymentDelete>>
export type DeploymentFailureContract = Assert<ExactKeys<DeploymentFailure, SpecDeploymentFailure>>
export type MeteredEligibilityContract = Assert<ExactKeys<MeteredEligibilityWire, SpecMeteredEligibility>>

// reserved — purchase and renew share the receipt (the handle buys, the CAS
// base extends); the quote's two VERDICTS are asserted arm by arm, because a
// key set over the whole union would see the common keys only (`sellable`).
export type ReservedQuoteSellableContract = Assert<ExactKeys<ReservedSellableQuote, SpecQuoteSellable>>
export type ReservedQuoteUnsellableContract = Assert<ExactKeys<ReservedUnsellableQuote, SpecQuoteUnsellable>>
export type ReservedMenuContract = Assert<ExactKeys<ReservedMenu, SpecReservedOptions>>
export type ReservedPurchaseContract = Assert<ExactKeys<ReservedEndpointPurchase, SpecReservedPurchase>>
export type ReservedRenewContract = Assert<ExactKeys<ReservedEndpointPurchase, SpecReservedRenew>>
export type ReservedPriceTableContract = Assert<ExactKeys<ReservedPriceTable, SpecReservedPriceTable>>

// training
export type TrainingJobsContract = Assert<ExactKeys<TrainingJobListPage, SpecTrainingJobs>>
export type TrainingJobDetailContract = Assert<ExactKeys<TrainingJobDetail, SpecTrainingJobDetail>>
export type TrainingJobCreateContract = Assert<ExactKeys<TrainingJobCreateWire, SpecTrainingJobCreate>>
export type TrainingLimitsContract = Assert<ExactKeys<TrainingLimitsWire, SpecTrainingLimits>>

// eval
export type EvalRunsContract = Assert<ExactKeys<EvalRunListPage, SpecEvalRuns>>
export type EvalRunDetailContract = Assert<ExactKeys<RunResponse, SpecEvalRunDetail>>
export type EvalRunCreateContract = Assert<ExactKeys<EvalRunCreateWire, SpecEvalRunCreate>>

// datasets
export type DatasetsContract = Assert<ExactKeys<DatasetListPage, SpecDatasets>>
export type DatasetCreateContract = Assert<ExactKeys<DatasetCreateWire, SpecDatasetCreate>>
export type DatasetDeleteContract = Assert<ExactKeys<DatasetDeletedWire, SpecDatasetDelete>>

// projects — the list answers `total` too; the console reads the rows only.
export type ProjectsListContract = Assert<SubsetKeys<ProjectsListWire, SpecProjects>>
export type ProjectDetailContract = Assert<ExactKeys<ProjectDetailWire, SpecProjectDetail>>
export type ProjectCreateContract = Assert<ExactKeys<ProjectDetailWire, SpecProjectCreate>>
export type ProjectPatchContract = Assert<ExactKeys<ProjectDetailWire, SpecProjectPatch>>
export type ProjectUsageContract = Assert<ExactKeys<ProjectUsageWire, SpecProjectUsage>>
export type ProjectSpendLinesContract = Assert<ExactKeys<ProjectSpendLinesWire, SpecProjectSpendLines>>
export type DeliveriesContract = Assert<SubsetKeys<DeliveriesWire, SpecDeliveries>>
export type DeliveryCreateContract = Assert<ExactKeys<DeliveryCreateWire, SpecDeliveryCreate>>

// contracts + balances — GET /balances has ONE console wrapper (the wallet
// face reads the same answer): the grant remainder and the retired debt figure
// are spec-only keys, and the row itself may be null until the first credit.
export type OrdersContract = Assert<ExactKeys<OrdersWire, SpecOrders>>
export type OrderCreateContract = Assert<ExactKeys<OrderWire, SpecOrderCreate>>
export type OrderCancelContract = Assert<ExactKeys<OrderWire, SpecOrderCancel>>
export type OrderCheckoutContract = Assert<ExactKeys<OrderCheckoutWire, SpecOrderCheckout>>
export type BalanceContract = Assert<SubsetKeys<BalanceWire, SpecBalances>>
export type BalanceEntriesContract = Assert<ExactKeys<BalanceEntriesWire, SpecBalanceEntries>>

// billing
export type StorageUsageContract = Assert<ExactKeys<BillingUsageResponse, SpecStorageUsage>>
export type EvalChargesContract = Assert<ExactKeys<EvalChargesWire, SpecEvalCharges>>
export type WalletTopupContract = Assert<ExactKeys<WalletTopupWire, SpecTopup>>
export type InvoiceRequestsContract = Assert<ExactKeys<InvoicesWire, SpecInvoiceRequests>>
export type InvoiceRequestCreateContract = Assert<ExactKeys<InvoiceRequestWire, SpecInvoiceRequestCreate>>

// observability
export type ObservabilityUsageContract = Assert<ExactKeys<ObservabilityUsage, SpecObservabilityUsage>>
export type ObservabilityDeploymentContract = Assert<ExactKeys<ObservabilityDeploymentWire, SpecObservabilityDeployment>>
export type ObservabilityTrainingContract = Assert<ExactKeys<ObservabilityTrainingWire, SpecObservabilityTraining>>

// audit — `total` counts the rows that still satisfy the cursor.
export type AuditEntriesContract = Assert<ExactKeys<AuditPage, SpecAuditEntries>>

// notifications — the routes answer the SaasKit envelope; the console sees
// the `data` payload (read-all and archive answer a COUNT).
export type InboxContract = Assert<ExactKeys<InboxPage, SpecInbox>>
export type NotificationReadContract = Assert<ExactKeys<NotificationReadWire, SpecNotificationRead>>
export type NotificationsReadAllContract = Assert<ExactKeys<NotificationsReadAllWire, SpecNotificationsReadAll>>
export type NotificationArchiveContract = Assert<ExactKeys<NotificationArchiveWire, SpecNotificationArchive>>

// announcements
export type PublicAnnouncementsContract = Assert<ExactKeys<PublicAnnouncementsWire, SpecPublicAnnouncements>>
export type AdminAnnouncementsContract = Assert<ExactKeys<AdminAnnouncementsWire, SpecAdminAnnouncements>>
export type AnnouncementCreateContract = Assert<ExactKeys<AnnouncementEntryWire, SpecAnnouncementCreate>>
export type AnnouncementUpdateContract = Assert<ExactKeys<AnnouncementEntryWire, SpecAnnouncementUpdate>>
export type AnnouncementDeleteContract = Assert<ExactKeys<AnnouncementDeleteWire, SpecAnnouncementDelete>>

// artifacts — the presigned upload family's wrappers.
export type InitUploadContract = Assert<ExactKeys<InitUploadWire, SpecInitUpload>>
export type MultipartInitContract = Assert<ExactKeys<MultipartInit, SpecMultipartInit>>
export type SignPartsContract = Assert<ExactKeys<MultipartSignPartsWire, SpecSignParts>>
export type ListPartsContract = Assert<ExactKeys<MultipartListPartsWire, SpecListParts>>
export type MultipartCompleteContract = Assert<ExactKeys<MultipartCompleteWire, SpecMultipartComplete>>
export type MultipartAbortContract = Assert<ExactKeys<MultipartAbortWire, SpecMultipartAbort>>

// The two routes whose answer is tolerated BARE: the console reads `.estimate`
// and falls back to the whole body, so the key SET cannot be compared.
export type TrainingEstimateContract = Assert<DigsKey<SpecTrainingEstimate, 'estimate'>>
export type ServerlessEstimateContract = Assert<DigsKey<SpecServerlessEstimate, 'estimate'>>

// sizing — the tolerated-bare route's DUG payload is still key-set-checked:
// the five-field user view equals the spec's ServerlessEstimate schema
// exactly, and the paid deploy (a schema-bearing route) asserts its whole
// wrapper.
export type ServerlessEstimatePayloadContract = Assert<ExactKeys<ServerlessEstimate, SpecServerlessEstimatePayload>>
export type ServerlessDeployContract = Assert<ExactKeys<ServerlessDeployResponse, SpecServerlessDeploy>>
