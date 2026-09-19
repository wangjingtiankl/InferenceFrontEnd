// Resource module — artifact storage presigned upload (/artifacts). React-free.
// POST /artifacts/blobs/init-upload → { uploadUrl, blobKey } (peels via generic rules —
// no matching keys, bare passthrough). PUT to uploadUrl happens at the call site (XHR
// for progress / raw fetch); complete dedups by sha256 → { blob: { sha256, … } } which
// the peeler leaves wrapped ('blob' value has no id — guarded singleton).
//
// Multipart (frontend-contract.md §7.1): init / sign-parts / list-parts / complete /
// abort under /artifacts/blobs/multipart/*. All five fetchers opt out of the generic
// peeler (peel:false + transport's peelEnvelope, same as hubImport.ts): {urls:[…]} and
// {parts:[…]} are single-array-key payloads the peeler would strip to a bare array,
// and the contract shape is kept verbatim so a sibling key can't change the parse.
import { apiFetch } from '@/lib/api'
import { peelEnvelope } from '@/lib/transport'

export function initBlobUpload(orgId: string, blobKey: string): Promise<{ uploadUrl: string; blobKey: string }> {
  return apiFetch<{ uploadUrl: string; blobKey: string }>('/artifacts/blobs/init-upload', {
    method: 'POST',
    orgId,
    body: JSON.stringify({ blobKey }),
  })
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

export type MultipartInit = { uploadId: string; key: string; partSize: number }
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

export async function initMultipartUpload(
  orgId: string,
  payload: { blobKey: string; sizeBytes: number; partSize?: number },
): Promise<MultipartInit> {
  const raw = await apiFetch<unknown>('/artifacts/blobs/multipart/init', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
    peel: false,
  })
  return peelEnvelope<MultipartInit>(raw)
}

export async function signMultipartParts(
  orgId: string,
  payload: { uploadId: string; key: string; partNumbers: number[] },
): Promise<MultipartPartUrl[]> {
  const raw = await apiFetch<unknown>('/artifacts/blobs/multipart/sign-parts', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
    peel: false,
  })
  return peelEnvelope<{ urls: MultipartPartUrl[] }>(raw).urls
}

export async function listMultipartParts(
  orgId: string,
  payload: { uploadId: string; key: string },
): Promise<MultipartStoredPart[]> {
  const raw = await apiFetch<unknown>('/artifacts/blobs/multipart/list-parts', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
    peel: false,
  })
  return peelEnvelope<{ parts: MultipartStoredPart[] }>(raw).parts
}

export async function completeMultipartUpload(orgId: string, payload: MultipartCompleteInput): Promise<{ blob: BlobRef }> {
  const raw = await apiFetch<unknown>('/artifacts/blobs/multipart/complete', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
    peel: false,
  })
  return peelEnvelope<{ blob: BlobRef }>(raw)
}

export async function abortMultipartUpload(
  orgId: string,
  payload: { uploadId: string; key: string },
): Promise<{ aborted: boolean }> {
  const raw = await apiFetch<unknown>('/artifacts/blobs/multipart/abort', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
    peel: false,
  })
  return peelEnvelope<{ aborted: boolean }>(raw)
}
