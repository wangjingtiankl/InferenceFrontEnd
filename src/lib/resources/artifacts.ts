// Resource module — artifact storage presigned upload (/artifacts). React-free.
// POST /artifacts/blobs/init-upload → { uploadUrl, blobKey } (peels via generic rules —
// no matching keys, bare passthrough). PUT to uploadUrl happens at the call site (XHR
// for progress / raw fetch); complete dedups by sha256 → { blob: { sha256, … } } which
// the peeler leaves wrapped ('blob' value has no id — guarded singleton).
import { apiFetch } from '@/lib/api'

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
