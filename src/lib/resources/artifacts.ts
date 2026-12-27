import { apiFetch } from '@/lib/api'

export function initBlobUpload(
  orgId: string,
  blobKey: string,
): Promise<InitUploadWire> {
  return apiFetch<InitUploadWire>(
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
  payload: { sha256: string; size: number; originalPath: string; uploadId: string },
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

export type InitUploadWire = {
  uploadUrl: string | null
  uploadId?: string | null
  requiredHeaders?: Record<string, string>
  blobKey: string
  exists?: boolean
}
export type MultipartSignPartsWire = { urls: MultipartPartUrl[] }
export type MultipartListPartsWire = { parts: MultipartStoredPart[] }
export type MultipartCompleteWire = { blob: BlobRef }
export type MultipartAbortWire = { aborted: boolean }

export const artifactsKeys = {
  all: (orgId: string | null) => ['artifacts', orgId] as const,
  manifestFiles: (modelId: string, versionId: string) => (orgId: string | null) => ['artifacts', orgId, 'manifest-files', modelId, versionId] as const,
}

export type VersionFile = { originalPath: string; sha256: string; size: number; url: string }
export type VersionFileList = { files: VersionFile[]; expiresInSec: number; expiresAt: string }

export function fetchManifestFiles(orgId: string, modelId: string, versionId: string): Promise<VersionFileList> {
  return apiFetch<VersionFileList>(`/artifacts/manifests/${modelId}/${versionId}/files`, { orgId })
}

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
  return (await apiFetch<MultipartSignPartsWire>('/artifacts/blobs/multipart/sign-parts', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })).urls
}

export async function listMultipartParts(
  orgId: string,
  payload: { uploadId: string; key: string },
): Promise<MultipartStoredPart[]> {
  return (await apiFetch<MultipartListPartsWire>('/artifacts/blobs/multipart/list-parts', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })).parts
}

export function completeMultipartUpload(orgId: string, payload: MultipartCompleteInput): Promise<{ blob: BlobRef }> {
  return apiFetch<MultipartCompleteWire>('/artifacts/blobs/multipart/complete', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}

export function abortMultipartUpload(
  orgId: string,
  payload: { uploadId: string; key: string },
): Promise<{ aborted: boolean }> {
  return apiFetch<MultipartAbortWire>('/artifacts/blobs/multipart/abort', {
    method: 'POST',
    orgId,
    body: JSON.stringify(payload),
  })
}
