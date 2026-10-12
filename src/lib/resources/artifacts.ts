// Resource module — artifact storage presigned upload (/artifacts). React-free.
// POST /artifacts/blobs/init-upload → { uploadUrl, blobKey } (flat payload —
// apiFetch's envelope strip leaves it verbatim). PUT to uploadUrl happens at
// the call site (XHR for progress / raw fetch); complete dedups by sha256 →
// { blob: { sha256, … } }.
//
// Multipart (frontend-contract.md §7.1): init / sign-parts / list-parts / complete /
// abort under /artifacts/blobs/multipart/*. Each fetcher declares its
// post-envelope wire shape and digs its own key — {urls:[…]}, {parts:[…]},
// {blob}, {aborted:true} — the contract shape is kept verbatim so a sibling
// key can't change the parse.
import { apiFetch } from '@/lib/api'

export function initBlobUpload(
  orgId: string,
  blobKey: string,
): Promise<{ uploadUrl: string | null; requiredHeaders?: Record<string, string>; blobKey: string; exists?: boolean }> {
  return apiFetch<{ uploadUrl: string | null; requiredHeaders?: Record<string, string>; blobKey: string; exists?: boolean }>(
    '/artifacts/blobs/init-upload',
    {
      method: 'POST',
      orgId,
      body: JSON.stringify({ blobKey }),
    },
  )
}

export function completeBlobUpload(
  orgId: string,
  payload: { sha256: string; size: number; originalPath: string },
): Promise<unknown> {
  return apiFetch('/artifacts/blobs/complete', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

export type MultipartInit = { uploadId: string | null; key: string; partSize: number; exists?: boolean }
export type MultipartPartUrl = { partNumber: number; url: string }
export type MultipartStoredPart = { partNumber: number; etag: string; size: number }
export type MultipartCompleteInput = {
  uploadId: string
  key: string
  sha256: string
  size: number
  originalPath: string
  parts: { partNumber: number; etag: string }[]
}
export type BlobRef = { sha256: string; size: number; originalPath: string | null }

export function initMultipartUpload(
  orgId: string,
  payload: { blobKey: string; sizeBytes: number; partSize?: number },
): Promise<MultipartInit> {
  return apiFetch<MultipartInit>('/artifacts/blobs/multipart/init', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

export async function signMultipartParts(
  orgId: string,
  payload: { uploadId: string; key: string; partNumbers: number[] },
): Promise<MultipartPartUrl[]> {
  return (await apiFetch<{ urls: MultipartPartUrl[] }>('/artifacts/blobs/multipart/sign-parts', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })).urls
}

export async function listMultipartParts(
  orgId: string,
  payload: { uploadId: string; key: string },
): Promise<MultipartStoredPart[]> {
  return (await apiFetch<{ parts: MultipartStoredPart[] }>('/artifacts/blobs/multipart/list-parts', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })).parts
}

export function completeMultipartUpload(orgId: string, payload: MultipartCompleteInput): Promise<{ blob: BlobRef }> {
  return apiFetch<{ blob: BlobRef }>('/artifacts/blobs/multipart/complete', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

export function abortMultipartUpload(
  orgId: string,
  payload: { uploadId: string; key: string },
): Promise<{ aborted: boolean }> {
  return apiFetch<{ aborted: boolean }>('/artifacts/blobs/multipart/abort', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}
