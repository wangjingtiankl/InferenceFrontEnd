// Resource module — artifact storage presigned upload (/artifacts) and the
// tenant-side retrieval exit added by gh #198 (manifest file list). React-free.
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

/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
export type InitUploadWire = {
  uploadUrl: string | null
  requiredHeaders?: Record<string, string>
  blobKey: string
  exists?: boolean
}
export type MultipartSignPartsWire = { urls: MultipartPartUrl[] }
export type MultipartListPartsWire = { parts: MultipartStoredPart[] }
export type MultipartCompleteWire = { blob: BlobRef }
export type MultipartAbortWire = { aborted: boolean }

// ── 取回出口（gh #198）──
// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const artifactsKeys = {
  all: (orgId: string | null) => ['artifacts', orgId] as const,
  manifestFiles: (modelId: string, versionId: string) => (orgId: string | null) => ['artifacts', orgId, 'manifest-files', modelId, versionId] as const,
}

/** 该版本 manifest 引用的一个 blob，附它的预签名公共读 GET。 */
export type VersionFile = { originalPath: string; sha256: string; size: number; url: string }
export type VersionFileList = { files: VersionFile[]; expiresInSec: number; expiresAt: string }

/**
 * GET /artifacts/manifests/:modelId/:versionId/files — 整体返回不 dig：有效期与清单
 * 是同一条契约的两半（弹层要按 expiresInSec 提示「链接还剩多久」），拆开就丢了关系。
 * `files[].url` 的字节取用走 @/lib/presign-download，不经 apiFetch（跨源、无 envelope、
 * 不带凭证）。请求不带 sha 是设计如此：键空间是内容寻址的 `blobs/{sha256}`，集合只从
 * 调用方自己组织的 manifest 里读。
 */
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
