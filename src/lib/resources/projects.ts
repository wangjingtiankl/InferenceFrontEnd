// Resource module — client projects (/projects). React-free.
// The delivery workbench's client dimension (gh #199 slice 1): the end client
// never becomes a platform user — a project is the org-owned attribution label
// every workload (dataset/training/eval/reserved deployment) can stamp at
// create, and the settlement ledgers roll its spend up under
// GET /projects/:projectId/usage. Deliveries package endpoint/report/version/
// adapter refs into a white-label manifest the studio hands to the client.
// Post-envelope wire shapes (ok() = {success, data}):
//   ok({projects,total}) / ok({deliveries,total}) → dig the collection key
//   ok({project}) / ok({delivery}) → dig the singleton key
//   ok({usage}) → dig .usage → ProjectSpend
//   export → text/markdown body (apiFetch<string>, same as eval export)
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type Project = components['schemas']['Project']
export type ProjectDelivery = components['schemas']['ProjectDelivery']
export type ProjectSpend = components['schemas']['ProjectSpend']
export type ProjectSpendLine = components['schemas']['ProjectSpendLine']
export type DeliveryItem = ProjectDelivery['items'][number]
export type DeliveryItemKind = DeliveryItem['kind']

/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
export type ProjectsListWire = { projects: Project[] }
export type ProjectDetailWire = { project: Project }
export type ProjectUsageWire = { usage: ProjectSpend }
export type ProjectSpendLinesWire = { lines: ProjectSpendLine[] }
export type DeliveriesWire = { deliveries: ProjectDelivery[] }
export type DeliveryCreateWire = { delivery: ProjectDelivery }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const projectsKeys = {
  all: (orgId: string | null) => ['projects', orgId] as const,
  list: (orgId: string | null) => ['projects', orgId, 'list'] as const,
  detail: (projectId: string) => (orgId: string | null) => ['projects', orgId, 'detail', projectId] as const,
  usage: (projectId: string) => (orgId: string | null) => ['projects', orgId, 'detail', projectId, 'usage'] as const,
  lines: (projectId: string) => (orgId: string | null) => ['projects', orgId, 'detail', projectId, 'lines'] as const,
  deliveries: (projectId: string) => (orgId: string | null) => ['projects', orgId, 'detail', projectId, 'deliveries'] as const,
}

/** GET /projects — the org's projects, newest first. */
export async function fetchProjects(orgId: string): Promise<Project[]> {
  return (await apiFetch<ProjectsListWire>('/projects', { orgId })).projects
}

/** GET /projects/:projectId — 404 on nonexistent or foreign-org. */
export async function fetchProject(orgId: string, projectId: string): Promise<Project> {
  return (await apiFetch<ProjectDetailWire>(`/projects/${projectId}`, { orgId })).project
}

/** POST /projects — create a client-engagement project. */
export async function createProject(
  orgId: string,
  input: { name: string; clientLabel?: string | null },
): Promise<Project> {
  return (await apiFetch<ProjectDetailWire>('/projects', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })).project
}

/** PATCH /projects/:projectId — rename / relabel / archive. Archived stops
 *  NEW attribution (workload creates + deliveries refuse it, 409); reads stay
 *  open. There is no un-archive — status only moves active → archived. */
export async function updateProject(
  orgId: string,
  projectId: string,
  input: { name?: string; clientLabel?: string | null; status?: 'active' | 'archived' },
): Promise<Project> {
  return (await apiFetch<ProjectDetailWire>(`/projects/${projectId}`, {
    method: 'PATCH',
    orgId,
    body: JSON.stringify(input),
  })).project
}

/** GET /projects/:projectId/usage — spend rollup over the settlement ledgers:
 *  metered inference/training/eval card-hour charges + reserved-endpoint
 *  purchase/renew debits. Storage drawdowns are org-level and never appear. */
export async function fetchProjectUsage(orgId: string, projectId: string): Promise<ProjectSpend> {
  return (await apiFetch<ProjectUsageWire>(`/projects/${projectId}/usage`, { orgId })).usage
}

/** GET /projects/:projectId/usage/lines — the row-level charge lines behind
 *  the rollup (gh #199 slice B1); they always foot to it. `refId` is the
 *  workload entity recovered from the metering key (null for the hashed
 *  reserved-purchase key); `refLabel` is the endpoint name where the entity
 *  carries one. */
export async function fetchProjectSpendLines(orgId: string, projectId: string): Promise<ProjectSpendLine[]> {
  return (await apiFetch<ProjectSpendLinesWire>(`/projects/${projectId}/usage/lines`, { orgId })).lines
}

/** GET /projects/:projectId/statement — the white-label reconciliation
 *  markdown (summary + line items; no orgId). Raw text body, .md download. */
export function exportProjectStatement(orgId: string, projectId: string): Promise<string> {
  return apiFetch<string>(`/projects/${projectId}/statement`, { orgId })
}

/** GET /projects/:projectId/deliveries — manifests, newest first. */
export async function fetchDeliveries(orgId: string, projectId: string): Promise<ProjectDelivery[]> {
  return (await apiFetch<DeliveriesWire>(`/projects/${projectId}/deliveries`, { orgId })).deliveries
}

/** POST /projects/:projectId/deliveries — package a delivery manifest. Each ref
 *  must resolve in the org; an entity attributed to a DIFFERENT project is
 *  refused (400 projects.DELIVERY_ITEM_INVALID); an adapter ref must be a
 *  fine_tune version; an archived project refuses packaging (409
 *  projects.PROJECT_ARCHIVED). */
export async function createDelivery(
  orgId: string,
  projectId: string,
  input: { title: string; items: DeliveryItem[] },
): Promise<ProjectDelivery> {
  return (await apiFetch<DeliveryCreateWire>(`/projects/${projectId}/deliveries`, {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })).delivery
}

/** GET /projects/:projectId/deliveries/:deliveryId/export — the white-label
 *  markdown handover (no orgId, no platform-internal identifiers). Returns the
 *  raw text body; the caller turns it into a .md download like eval export. */
export function exportDelivery(orgId: string, projectId: string, deliveryId: string): Promise<string> {
  return apiFetch<string>(`/projects/${projectId}/deliveries/${deliveryId}/export`, { orgId })
}
