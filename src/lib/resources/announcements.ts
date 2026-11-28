import { apiFetch } from '@/lib/api'
import { toConsolePath, toPublicPath } from '@/lib/consolePath'
import type { components } from '@/types/openapi'

export type PublicAnnouncement = components['schemas']['PublicAnnouncement']
export type AdminAnnouncement = components['schemas']['Announcement']
export type AnnouncementKind = PublicAnnouncement['kind']

export type PublicAnnouncementsWire = { items: PublicAnnouncement[] }
export type AdminAnnouncementsWire = { items: AdminAnnouncement[] }
export type AnnouncementEntryWire = { entry: AdminAnnouncement }
export type AnnouncementDeleteWire = { deleted: true }

export interface CreateAnnouncementInput {
  kind?: AnnouncementKind
  pinned?: boolean
  titleZh: string
  bodyZh?: string
  titleEn?: string | null
  bodyEn?: string | null
  actionUrl?: string | null
  startsAt?: string | null
  endsAt?: string | null
}

export type UpdateAnnouncementInput = Partial<CreateAnnouncementInput>

export const announcementsKeys = {
  public: ['announcements', 'public'] as const,
  admin: ['announcements', 'admin'] as const,
}

export async function fetchPublicAnnouncements(): Promise<PublicAnnouncement[]> {
  return (await apiFetch<PublicAnnouncementsWire>('/announcements')).items
}

export async function fetchAdminAnnouncements(): Promise<AdminAnnouncement[]> {
  return (await apiFetch<AdminAnnouncementsWire>('/admin/announcements')).items
}

export async function createAnnouncement(input: CreateAnnouncementInput): Promise<AdminAnnouncement> {
  return (await apiFetch<AnnouncementEntryWire>('/admin/announcements', {
    method: 'POST',
    body: JSON.stringify(input),
  })).entry
}

export async function updateAnnouncement(
  announcementId: string,
  input: UpdateAnnouncementInput,
): Promise<AdminAnnouncement> {
  return (await apiFetch<AnnouncementEntryWire>(
    `/admin/announcements/${encodeURIComponent(announcementId)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  )).entry
}

export async function deleteAnnouncement(announcementId: string): Promise<void> {
  await apiFetch<AnnouncementDeleteWire>(`/admin/announcements/${encodeURIComponent(announcementId)}`, { method: 'DELETE' })
}

export function announcementActionPath(item: Pick<PublicAnnouncement, 'actionUrl'>): string | null {
  return toConsolePath(item.actionUrl)
}

export function announcementPublicActionPath(item: Pick<PublicAnnouncement, 'actionUrl'>): string | null {
  return toPublicPath(item.actionUrl)
}

export function announcementTitle(item: PublicAnnouncement, locale: string): string {
  return (locale.startsWith('en') ? item.titleEn : null) ?? item.titleZh
}

export function announcementBody(item: PublicAnnouncement, locale: string): string {
  return (locale.startsWith('en') ? item.bodyEn : null) ?? item.bodyZh
}
