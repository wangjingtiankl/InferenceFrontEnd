import { apiFetch } from '@/lib/api'
import type { DedicatedProfile, DedicatedProfileInput, DedicatedProfilePatch } from '@/types/api'

export type DedicatedProfilesListWire = { profiles: DedicatedProfile[] }
export type DedicatedProfileDetailWire = { profile: DedicatedProfile }
export type DedicatedProfileDeletedWire = { deleted: boolean }

export const dedicatedProfilesKeys = {
  all: ['admin', 'dedicated-model-profiles'] as const,
  detail: (profileId: string) => ['admin', 'dedicated-model-profiles', profileId] as const,
}

export async function fetchDedicatedProfiles(): Promise<DedicatedProfile[]> {
  return (await apiFetch<DedicatedProfilesListWire>('/admin/dedicated-model-profiles')).profiles
}

export async function fetchDedicatedProfile(profileId: string): Promise<DedicatedProfile> {
  return (await apiFetch<DedicatedProfileDetailWire>(`/admin/dedicated-model-profiles/${encodeURIComponent(profileId)}`)).profile
}

export async function createDedicatedProfile(input: DedicatedProfileInput): Promise<DedicatedProfile> {
  return (
    await apiFetch<DedicatedProfileDetailWire>('/admin/dedicated-model-profiles', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).profile
}

export async function replaceDedicatedProfile(profileId: string, input: DedicatedProfileInput): Promise<DedicatedProfile> {
  return (
    await apiFetch<DedicatedProfileDetailWire>(`/admin/dedicated-model-profiles/${encodeURIComponent(profileId)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  ).profile
}

export async function patchDedicatedProfile(profileId: string, patch: DedicatedProfilePatch): Promise<DedicatedProfile> {
  return (
    await apiFetch<DedicatedProfileDetailWire>(`/admin/dedicated-model-profiles/${encodeURIComponent(profileId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })
  ).profile
}

export async function deleteDedicatedProfile(profileId: string): Promise<void> {
  await apiFetch<DedicatedProfileDeletedWire>(`/admin/dedicated-model-profiles/${encodeURIComponent(profileId)}`, {
    method: 'DELETE',
  })
}
