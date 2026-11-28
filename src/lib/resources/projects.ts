import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type Project = components['schemas']['Project']
export type ProjectDelivery = components['schemas']['ProjectDelivery']
export type ProjectSpend = components['schemas']['ProjectSpend']
export type ProjectSpendLine = components['schemas']['ProjectSpendLine']
export type DeliveryItem = ProjectDelivery['items'][number]
export type DeliveryItemKind = DeliveryItem['kind']

export type ProjectsListWire = { projects: Project[] }
export type ProjectDetailWire = { project: Project }
export type ProjectUsageWire = { usage: ProjectSpend }
export type ProjectSpendLinesWire = { lines: ProjectSpendLine[] }
export type DeliveriesWire = { deliveries: ProjectDelivery[] }
export type DeliveryCreateWire = { delivery: ProjectDelivery }

export const projectsKeys = {
  all: (orgId: string | null) => ['projects', orgId] as const,
  list: (orgId: string | null) => ['projects', orgId, 'list'] as const,
  detail: (projectId: string) => (orgId: string | null) => ['projects', orgId, 'detail', projectId] as const,
  usage: (projectId: string) => (orgId: string | null) => ['projects', orgId, 'detail', projectId, 'usage'] as const,
  lines: (projectId: string) => (orgId: string | null) => ['projects', orgId, 'detail', projectId, 'lines'] as const,
  deliveries: (projectId: string) => (orgId: string | null) => ['projects', orgId, 'detail', projectId, 'deliveries'] as const,
}

export async function fetchProjects(orgId: string): Promise<Project[]> {
  return (await apiFetch<ProjectsListWire>('/projects', { orgId })).projects
}

export async function fetchProject(orgId: string, projectId: string): Promise<Project> {
  return (await apiFetch<ProjectDetailWire>(`/projects/${projectId}`, { orgId })).project
}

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

export async function fetchProjectUsage(orgId: string, projectId: string): Promise<ProjectSpend> {
  return (await apiFetch<ProjectUsageWire>(`/projects/${projectId}/usage`, { orgId })).usage
}

export async function fetchProjectSpendLines(orgId: string, projectId: string): Promise<ProjectSpendLine[]> {
  return (await apiFetch<ProjectSpendLinesWire>(`/projects/${projectId}/usage/lines`, { orgId })).lines
}

export function exportProjectStatement(orgId: string, projectId: string): Promise<string> {
  return apiFetch<string>(`/projects/${projectId}/statement`, { orgId })
}

export async function fetchDeliveries(orgId: string, projectId: string): Promise<ProjectDelivery[]> {
  return (await apiFetch<DeliveriesWire>(`/projects/${projectId}/deliveries`, { orgId })).deliveries
}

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

export function exportDelivery(orgId: string, projectId: string, deliveryId: string): Promise<string> {
  return apiFetch<string>(`/projects/${projectId}/deliveries/${deliveryId}/export`, { orgId })
}
