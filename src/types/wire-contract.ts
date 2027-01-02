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
import type { ApiKeyRevokeWire, ApiKeyRotateWire } from '@/lib/resources/apiKeys'
import type { OrgMemberWire } from '@/lib/resources/members'
import type {
  ReservedEndpointPurchase,
  ReservedMenu,
  ReservedPriceTable,
  ReservedSellableQuote,
  ReservedUnsellableQuote,
} from '@/lib/resources/reservedEndpoints'
import type {
  GpuCatalogWire,
  ServerlessDeployResponse,
  ServerlessEstimate,
  SizingPlanWire,
} from '@/lib/resources/sizing'
import type {
  DedicatedProfilesListWire,
  DedicatedProfileDetailWire,
  DedicatedProfileDeletedWire,
} from '@/lib/resources/dedicatedProfiles'


type Keys<T> = Extract<keyof T, string>

type ExactKeys<Console, Spec> = [Exclude<Keys<Console>, Keys<Spec>>] extends [never]
  ? [Exclude<Keys<Spec>, Keys<Console>>] extends [never]
    ? true
    : { 'spec-only keys (the console does not dig them — use SubsetKeys instead)': Exclude<Keys<Spec>, Keys<Console>> }
  : { 'console-only keys (NOT in the spec — a renamed or invented key)': Exclude<Keys<Console>, Keys<Spec>> }

type SubsetKeys<Console, Spec> = [Exclude<Keys<Console>, Keys<Spec>>] extends [never]
  ? true
  : { 'console-only keys (NOT in the spec — a renamed or invented key)': Exclude<Keys<Console>, Keys<Spec>> }

type DigsKey<Spec, Key extends string> = Key extends Keys<Spec>
  ? true
  : { 'the dug key is not on the wire': Key }

type Assert<T extends true> = T


type SpecModelsList = paths['/api/models']['get']['responses'][200]['content']['application/json']
type SpecModelDetail = paths['/api/models/{modelId}']['get']['responses'][200]['content']['application/json']
type SpecModelDelete = paths['/api/models/{modelId}']['delete']['responses'][200]['content']['application/json']
type SpecModelVersions = paths['/api/models/{modelId}/versions']['get']['responses'][200]['content']['application/json']
type SpecModelVersion = paths['/api/models/{modelId}/versions/{versionId}']['get']['responses'][200]['content']['application/json']
type SpecModelVersionCreate = paths['/api/models/{modelId}/versions']['post']['responses'][200]['content']['application/json']

type SpecDeploymentsList = paths['/api/deployments']['get']['responses'][200]['content']['application/json']
type SpecDeploymentCreate = paths['/api/deployments']['post']['responses'][201]['content']['application/json']
type SpecDeploymentDetail = paths['/api/deployments/{deploymentId}']['get']['responses'][200]['content']['application/json']
type SpecDeploymentPatch = paths['/api/deployments/{deploymentId}']['patch']['responses'][200]['content']['application/json']
type SpecDeploymentDelete = paths['/api/deployments/{deploymentId}']['delete']['responses'][200]['content']['application/json']
type SpecDeploymentFailure =
  paths['/api/deployments/{deploymentId}/failure']['get']['responses'][200]['content']['application/json']
type SpecMeteredEligibility = paths['/api/deployments/metered-eligibility']['get']['responses'][200]['content']['application/json']

type SpecReservedQuote = paths['/api/deployments/reserved/quote']['post']['responses'][200]['content']['application/json']
type SpecReservedOptions = paths['/api/deployments/reserved/options']['get']['responses'][200]['content']['application/json']
type SpecReservedPurchase = paths['/api/deployments/reserved']['post']['responses'][200]['content']['application/json']
type SpecReservedRenew = paths['/api/deployments/{deploymentId}/renew']['post']['responses'][200]['content']['application/json']
type SpecReservedPriceTable = paths['/api/deployments/{deploymentId}/reserved-price']['get']['responses'][200]['content']['application/json']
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

type SpecApiKeyRevoke = paths['/api/api-keys/{keyId}']['delete']['responses'][200]['content']['application/json']
type SpecApiKeyRotate = paths['/api/api-keys/{keyId}/rotate']['post']['responses'][201]['content']['application/json']
type SpecMemberRoleUpdate = paths['/api/orgs/{orgId}/members/{userId}']['patch']['responses'][200]['content']['application/json']

type SpecServerlessEstimate = paths['/api/sizing/serverless-estimate']['post']['responses'][200]['content']['application/json']
type SpecServerlessEstimatePayload = NonNullable<SpecServerlessEstimate['estimate']>
type SpecServerlessDeploy = paths['/api/deployments/serverless']['post']['responses'][200]['content']['application/json']
type SpecGpuCatalog = paths['/api/gpu/catalog']['get']['responses'][200]['content']['application/json']
type SpecSizingPlan = paths['/api/sizing/plan']['post']['responses'][200]['content']['application/json']['data']
type SpecDedicatedProfilesList = paths['/api/admin/dedicated-model-profiles']['get']['responses'][200]['content']['application/json']['data']
type SpecDedicatedProfileCreate = paths['/api/admin/dedicated-model-profiles']['post']['responses'][201]['content']['application/json']['data']
type SpecDedicatedProfileGet = paths['/api/admin/dedicated-model-profiles/{profileId}']['get']['responses'][200]['content']['application/json']['data']
type SpecDedicatedProfilePut = paths['/api/admin/dedicated-model-profiles/{profileId}']['put']['responses'][200]['content']['application/json']['data']
type SpecDedicatedProfilePatch = paths['/api/admin/dedicated-model-profiles/{profileId}']['patch']['responses'][200]['content']['application/json']['data']
type SpecDedicatedProfileDelete = paths['/api/admin/dedicated-model-profiles/{profileId}']['delete']['responses'][200]['content']['application/json']['data']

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


export type ModelsListContract = Assert<ExactKeys<ModelListPage, SpecModelsList>>
export type ModelDetailContract = Assert<ExactKeys<ModelDetailWire, SpecModelDetail>>
export type ModelVersionsContract = Assert<ExactKeys<ModelVersionsWire, SpecModelVersions>>
export type ModelVersionContract = Assert<ExactKeys<ModelVersionWire, SpecModelVersion>>
export type ModelVersionCreateContract = Assert<ExactKeys<ModelVersionWire, SpecModelVersionCreate>>
export type ModelDeleteContract = Assert<ExactKeys<ModelDeletedWire, SpecModelDelete>>

export type DeploymentsListContract = Assert<ExactKeys<DeploymentListPage, SpecDeploymentsList>>
export type DeploymentCreateContract = Assert<ExactKeys<DeploymentDetailWire, SpecDeploymentCreate>>
export type DeploymentDetailContract = Assert<ExactKeys<DeploymentDetailWire, SpecDeploymentDetail>>
export type DeploymentPatchContract = Assert<ExactKeys<DeploymentDetailWire, SpecDeploymentPatch>>
export type DeploymentDeleteContract = Assert<ExactKeys<DeploymentDeletedWire, SpecDeploymentDelete>>
export type DeploymentFailureContract = Assert<ExactKeys<DeploymentFailure, SpecDeploymentFailure>>
export type MeteredEligibilityContract = Assert<ExactKeys<MeteredEligibilityWire, SpecMeteredEligibility>>

export type ReservedQuoteSellableContract = Assert<ExactKeys<ReservedSellableQuote, SpecQuoteSellable>>
export type ReservedQuoteUnsellableContract = Assert<ExactKeys<ReservedUnsellableQuote, SpecQuoteUnsellable>>
export type ReservedMenuContract = Assert<ExactKeys<ReservedMenu, SpecReservedOptions>>
export type ReservedPurchaseContract = Assert<ExactKeys<ReservedEndpointPurchase, SpecReservedPurchase>>
export type ReservedRenewContract = Assert<ExactKeys<ReservedEndpointPurchase, SpecReservedRenew>>
export type ReservedPriceTableContract = Assert<ExactKeys<ReservedPriceTable, SpecReservedPriceTable>>

export type TrainingJobsContract = Assert<ExactKeys<TrainingJobListPage, SpecTrainingJobs>>
export type TrainingJobDetailContract = Assert<ExactKeys<TrainingJobDetail, SpecTrainingJobDetail>>
export type TrainingJobCreateContract = Assert<ExactKeys<TrainingJobCreateWire, SpecTrainingJobCreate>>
export type TrainingLimitsContract = Assert<ExactKeys<TrainingLimitsWire, SpecTrainingLimits>>

export type EvalRunsContract = Assert<ExactKeys<EvalRunListPage, SpecEvalRuns>>
export type EvalRunDetailContract = Assert<ExactKeys<RunResponse, SpecEvalRunDetail>>
export type EvalRunCreateContract = Assert<ExactKeys<EvalRunCreateWire, SpecEvalRunCreate>>

export type DatasetsContract = Assert<ExactKeys<DatasetListPage, SpecDatasets>>
export type DatasetCreateContract = Assert<ExactKeys<DatasetCreateWire, SpecDatasetCreate>>
export type DatasetDeleteContract = Assert<ExactKeys<DatasetDeletedWire, SpecDatasetDelete>>

export type ProjectsListContract = Assert<SubsetKeys<ProjectsListWire, SpecProjects>>
export type ProjectDetailContract = Assert<ExactKeys<ProjectDetailWire, SpecProjectDetail>>
export type ProjectCreateContract = Assert<ExactKeys<ProjectDetailWire, SpecProjectCreate>>
export type ProjectPatchContract = Assert<ExactKeys<ProjectDetailWire, SpecProjectPatch>>
export type ProjectUsageContract = Assert<ExactKeys<ProjectUsageWire, SpecProjectUsage>>
export type ProjectSpendLinesContract = Assert<ExactKeys<ProjectSpendLinesWire, SpecProjectSpendLines>>
export type DeliveriesContract = Assert<SubsetKeys<DeliveriesWire, SpecDeliveries>>
export type DeliveryCreateContract = Assert<ExactKeys<DeliveryCreateWire, SpecDeliveryCreate>>

export type OrdersContract = Assert<ExactKeys<OrdersWire, SpecOrders>>
export type OrderCreateContract = Assert<ExactKeys<OrderWire, SpecOrderCreate>>
export type OrderCancelContract = Assert<ExactKeys<OrderWire, SpecOrderCancel>>
export type OrderCheckoutContract = Assert<ExactKeys<OrderCheckoutWire, SpecOrderCheckout>>
export type BalanceContract = Assert<SubsetKeys<BalanceWire, SpecBalances>>
export type BalanceEntriesContract = Assert<ExactKeys<BalanceEntriesWire, SpecBalanceEntries>>

export type StorageUsageContract = Assert<ExactKeys<BillingUsageResponse, SpecStorageUsage>>
export type EvalChargesContract = Assert<ExactKeys<EvalChargesWire, SpecEvalCharges>>
export type WalletTopupContract = Assert<ExactKeys<WalletTopupWire, SpecTopup>>
export type InvoiceRequestsContract = Assert<ExactKeys<InvoicesWire, SpecInvoiceRequests>>
export type InvoiceRequestCreateContract = Assert<ExactKeys<InvoiceRequestWire, SpecInvoiceRequestCreate>>

export type ObservabilityUsageContract = Assert<ExactKeys<ObservabilityUsage, SpecObservabilityUsage>>
export type ObservabilityDeploymentContract = Assert<ExactKeys<ObservabilityDeploymentWire, SpecObservabilityDeployment>>
export type ObservabilityTrainingContract = Assert<ExactKeys<ObservabilityTrainingWire, SpecObservabilityTraining>>

export type AuditEntriesContract = Assert<ExactKeys<AuditPage, SpecAuditEntries>>

export type ApiKeyRevokeContract = Assert<ExactKeys<ApiKeyRevokeWire, SpecApiKeyRevoke>>
export type ApiKeyRotateContract = Assert<ExactKeys<ApiKeyRotateWire, SpecApiKeyRotate>>
export type MemberRoleUpdateContract = Assert<ExactKeys<OrgMemberWire, SpecMemberRoleUpdate>>

export type InboxContract = Assert<ExactKeys<InboxPage, SpecInbox>>
export type NotificationReadContract = Assert<ExactKeys<NotificationReadWire, SpecNotificationRead>>
export type NotificationsReadAllContract = Assert<ExactKeys<NotificationsReadAllWire, SpecNotificationsReadAll>>
export type NotificationArchiveContract = Assert<ExactKeys<NotificationArchiveWire, SpecNotificationArchive>>

export type PublicAnnouncementsContract = Assert<ExactKeys<PublicAnnouncementsWire, SpecPublicAnnouncements>>
export type AdminAnnouncementsContract = Assert<ExactKeys<AdminAnnouncementsWire, SpecAdminAnnouncements>>
export type AnnouncementCreateContract = Assert<ExactKeys<AnnouncementEntryWire, SpecAnnouncementCreate>>
export type AnnouncementUpdateContract = Assert<ExactKeys<AnnouncementEntryWire, SpecAnnouncementUpdate>>
export type AnnouncementDeleteContract = Assert<ExactKeys<AnnouncementDeleteWire, SpecAnnouncementDelete>>

export type InitUploadContract = Assert<ExactKeys<InitUploadWire, SpecInitUpload>>
export type MultipartInitContract = Assert<ExactKeys<MultipartInit, SpecMultipartInit>>
export type SignPartsContract = Assert<ExactKeys<MultipartSignPartsWire, SpecSignParts>>
export type ListPartsContract = Assert<ExactKeys<MultipartListPartsWire, SpecListParts>>
export type MultipartCompleteContract = Assert<ExactKeys<MultipartCompleteWire, SpecMultipartComplete>>
export type MultipartAbortContract = Assert<ExactKeys<MultipartAbortWire, SpecMultipartAbort>>

export type TrainingEstimateContract = Assert<DigsKey<SpecTrainingEstimate, 'estimate'>>
export type ServerlessEstimateContract = Assert<DigsKey<SpecServerlessEstimate, 'estimate'>>

export type ServerlessEstimatePayloadContract = Assert<ExactKeys<ServerlessEstimate, SpecServerlessEstimatePayload>>
export type ServerlessDeployContract = Assert<ExactKeys<ServerlessDeployResponse, SpecServerlessDeploy>>
export type GpuCatalogContract = Assert<ExactKeys<GpuCatalogWire, SpecGpuCatalog>>
export type SizingPlanContract = Assert<ExactKeys<SizingPlanWire, SpecSizingPlan>>
export type DedicatedProfilesListContract = Assert<ExactKeys<DedicatedProfilesListWire, SpecDedicatedProfilesList>>
export type DedicatedProfileCreateContract = Assert<ExactKeys<DedicatedProfileDetailWire, SpecDedicatedProfileCreate>>
export type DedicatedProfileGetContract = Assert<ExactKeys<DedicatedProfileDetailWire, SpecDedicatedProfileGet>>
export type DedicatedProfilePutContract = Assert<ExactKeys<DedicatedProfileDetailWire, SpecDedicatedProfilePut>>
export type DedicatedProfilePatchContract = Assert<ExactKeys<DedicatedProfileDetailWire, SpecDedicatedProfilePatch>>
export type DedicatedProfileDeleteContract = Assert<ExactKeys<DedicatedProfileDeletedWire, SpecDedicatedProfileDelete>>
