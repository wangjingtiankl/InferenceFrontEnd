import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { formatApiDate, getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { ApiKey, CreatedApiKey } from '@/types/api'

type KeysResponse =
  | { keys: ApiKey[] }
  | { data: ApiKey[] }
  | { data: { keys: ApiKey[] } }
  | ApiKey[]

function extractKeys(raw: KeysResponse | undefined): ApiKey[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'object' && raw !== null) {
    if ('keys' in raw && Array.isArray((raw as { keys: unknown }).keys)) return (raw as { keys: ApiKey[] }).keys
    if ('data' in raw) {
      const d = (raw as { data: unknown }).data
      if (Array.isArray(d)) return d as ApiKey[]
      if (d && typeof d === 'object' && 'keys' in d && Array.isArray((d as { keys: unknown }).keys)) {
        return (d as { keys: ApiKey[] }).keys
      }
    }
  }
  return []
}

function extractPlaintext(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.key === 'string' && r.key.startsWith('sk-')) return r.key
  if (r.data && typeof r.data === 'object') {
    const d = r.data as Record<string, unknown>
    if (typeof d.key === 'string' && d.key.startsWith('sk-')) return d.key
  }
  return null
}

function formatCreatedAt(iso: string): string {
  return formatApiDate(iso)
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return `${error.code}: ${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

export function ApiKeys() {
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [lastKey, setLastKey] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [revokeErr, setRevokeErr] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'name'>('newest')

  useEffect(() => {
    if (!activeOrgId) return
    void getStoredApiKey(activeOrgId)
  }, [activeOrgId])

  const list = useQuery({
    queryKey: ['api-keys', activeOrgId],
    queryFn: () => apiFetch<KeysResponse>('/api-keys', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const trimmed = name.trim()
  const keys = extractKeys(list.data)
  const isDuplicate = trimmed.length > 0 && keys.some((k) => k.name === trimmed)
  const isNameEmpty = !trimmed

  const create = useMutation({
    mutationFn: () =>
      apiFetch<CreatedApiKey>('/api-keys', {
        method: 'POST',
        orgId: activeOrgId ?? undefined,
        body: JSON.stringify({ name: trimmed }),
      }),
    onSuccess: (data) => {
      const key = extractPlaintext(data)
      if (key) {
        setLastKey(key)
        setCopied(false)
        if (activeOrgId) setStoredApiKey(activeOrgId, key)
      }
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['api-keys', activeOrgId] })
    },
    onError: (e) => {
      if (e instanceof ApiError) setErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setErr(e.message)
      else setErr('Failed to create key')
    },
  })

  const revoke = useMutation({
    mutationFn: (id: string) => apiFetch<unknown>('/api-keys/' + id, { method: 'DELETE', orgId: activeOrgId ?? undefined }),
    onSuccess: () => {
      setRevokeId(null)
      setRevokeErr(null)
      void qc.invalidateQueries({ queryKey: ['api-keys', activeOrgId] })
    },
    onError: (e) => {
      if (e instanceof ApiError) setRevokeErr(`${e.code}: ${e.message}`)
      else if (e instanceof Error) setRevokeErr(e.message)
      else setRevokeErr('Failed to revoke key')
    },
  })

  if (!activeOrgId) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div role="alert" className="flex items-center gap-2 text-sm text-[oklch(0.42_0.015_55)]">
            Select an organization to manage API keys.
          </div>
          <p className="mt-2 text-xs text-[oklch(0.50_0.02_55)]">Choose an org to view and create gateway keys.</p>
        </CardContent>
      </Card>
    )
  }

  const filtered = (() => {
    let out = [...keys].filter(
      (k) => !q || k.name.toLowerCase().includes(q.toLowerCase()) || (k.prefix ?? '').toLowerCase().includes(q.toLowerCase()),
    )
    out.sort((a, b) => {
      if (sort === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      if (sort === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      return a.name.localeCompare(b.name)
    })
    return out
  })()

  const handleCopy = async () => {
    if (!lastKey) return
    await navigator.clipboard.writeText(lastKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleCreateSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isNameEmpty || isDuplicate || create.isPending) return
    create.mutate()
  }

  return (
    <div className="space-y-6">
      {/* Header: serif H1 + single helper line per spec */}
      <div className="space-y-1">
        <h1 className="font-serif text-2xl font-bold tracking-tight text-[oklch(0.21_0.015_55)]">密钥 API Keys</h1>
        <p className="text-sm text-[oklch(0.50_0.02_55)] max-w-[65ch]">
          Org-scoped Bearer tokens for gateway inference <span aria-hidden="true">·</span> <span className="font-mono text-xs">sk-…</span> prefix logged,
          plaintext shown once.
        </p>
      </div>

      {/* Create Card */}
      <Card>
        <CardHeader>
          <CardTitle>Create key</CardTitle>
          <CardDescription>Create a new API key. Plaintext is shown once — store it securely.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleCreateSubmit} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="apikey-name">Name</Label>
                <Input
                  id="apikey-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. playground-ci"
                  maxLength={64}
                  aria-describedby={isDuplicate ? 'apikey-name-duplicate' : undefined}
                />
                {isDuplicate && (
                  <p id="apikey-name-duplicate" role="alert" className="text-xs text-amber-700">
                    Name already exists — choose a unique name
                  </p>
                )}
                <p className="text-xs text-[oklch(0.50_0.02_55)]">
                  Name is for you only — not the token. Scopes default to inference; manage per-key below.
                </p>
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={create.isPending || isNameEmpty || isDuplicate}>
                  {create.isPending ? 'Creating…' : 'Create'}
                </Button>
              </div>
            </div>
          </form>

          {lastKey && (
            <div className="rounded-xl bg-amber-50 p-3 border border-amber-200">
              <div className="text-xs font-semibold text-amber-900">Copy now — shown once. This key will not be displayed again.</div>
              <div className="mt-2 flex items-center gap-2 flex-wrap">
                <code
                  title={lastKey}
                  className="flex-1 min-w-0 break-all font-mono text-xs text-[oklch(0.21_0.015_55)] bg-white rounded p-2 border border-amber-200"
                >
                  {lastKey}
                </code>
                <Button size="default" variant="outline" onClick={handleCopy}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Link to="/playground" className="text-xs underline-offset-4 hover:underline text-[oklch(0.42_0.015_55)]">
                  Go to Playground <span aria-hidden="true">→</span> key prefilled
                </Link>
              </div>
              <span aria-live="polite" className="sr-only">
                {copied ? 'Key copied to clipboard' : ''}
              </span>
              <p className="mt-2 text-xs leading-4 text-amber-800">Stored securely for Playground. Keep it secret.</p>
            </div>
          )}

          {err && (
            <div role="alert" className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              <p className="font-mono text-xs break-words">{err}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* List Card */}
      <Card>
        <CardHeader>
          <CardTitle>Keys</CardTitle>
          <CardDescription>Masked keys for your organization. Plaintext is never shown again.</CardDescription>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <Badge variant="outline" aria-busy="true" aria-label="Loading keys" className="animate-pulse font-mono text-xs">
              Loading…
            </Badge>
          ) : list.isError ? (
            <div role="alert" className="rounded bg-red-50 border border-red-200 p-3 text-sm text-red-700">
              <p className="font-mono text-xs break-words">{errorMessage(list.error)}</p>
              <Button variant="outline" size="sm" className="mt-2" onClick={() => void list.refetch()}>
                Retry
              </Button>
            </div>
          ) : keys.length === 0 ? (
            <div className="text-sm text-[oklch(0.50_0.02_55)]">
              No keys yet. Create one above — it will appear here as a masked prefix.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-xs text-[oklch(0.42_0.015_55)]">
                  {keys.length} key{keys.length !== 1 ? 's' : ''}
                </span>
                <div className="flex gap-2">
                  <Input
                    placeholder="Filter by name or prefix"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    className="h-8 w-40 text-xs"
                  />
                  <Select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as typeof sort)}
                    className="h-8 w-28 text-xs"
                  >
                    <option value="newest">Newest</option>
                    <option value="oldest">Oldest</option>
                    <option value="name">Name</option>
                  </Select>
                </div>
              </div>

              {filtered.length === 0 ? (
                <p className="text-sm text-[oklch(0.50_0.02_55)]">No matches for “{q}”.</p>
              ) : (
                <div className="space-y-2">
                  {filtered.map((k) => (
                    <div
                      key={k.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[oklch(0.92_0.01_75)] bg-white p-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="font-mono text-[10px] text-[oklch(0.42_0.015_55)] max-w-[14ch] truncate"
                            title={k.id}
                          >
                            {k.id}
                          </span>
                          <span
                            className="text-sm font-medium text-[oklch(0.21_0.015_55)] max-w-[20ch] truncate"
                            title={k.name}
                          >
                            {k.name}
                          </span>
                          <Badge variant="secondary">{k.prefix ?? 'sk-…'} masked</Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="font-mono text-xs text-[oklch(0.42_0.015_55)]"
                            title={k.createdAt}
                          >
                            {formatCreatedAt(k.createdAt)}
                          </span>
                          <span className="flex flex-wrap gap-1">
                            {k.scopes?.length ? (
                              k.scopes.map((s) => (
                                <Badge key={s} variant="secondary" className="font-mono text-[10px]">
                                  {s}
                                </Badge>
                              ))
                            ) : (
                              <Badge variant="outline">active</Badge>
                            )}
                          </span>
                        </div>
                      </div>
                      <div className="shrink-0">
                        {revokeId === k.id ? (
                          <div role="alert" className="rounded bg-red-50 border border-red-200 p-2 text-xs text-red-700">
                            <div>Revoke {k.name}? This cannot be undone.</div>
                            {revokeErr && <p className="mt-1 font-mono text-[10px] break-words">{revokeErr}</p>}
                            <div className="mt-2 flex gap-2">
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={revoke.isPending}
                                onClick={() => revoke.mutate(k.id)}
                              >
                                {revoke.isPending ? 'Revoking…' : 'Confirm revoke'}
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => { setRevokeId(null); setRevokeErr(null) }}>
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Button variant="outline" size="sm" onClick={() => { setRevokeId(k.id); setRevokeErr(null) }}>
                            Revoke
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {import.meta.env.DEV && keys.length > 0 && (
            <details className="mt-4">
              <summary className="cursor-pointer text-xs text-[oklch(0.42_0.015_55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.58_0.14_35)] rounded">
                Raw response
              </summary>
              <pre className="mt-2 overflow-auto rounded-xl bg-zinc-900 p-3 text-xs text-zinc-100">
                {JSON.stringify(list.data, null, 2)}
              </pre>
            </details>
          )}
          {!import.meta.env.DEV && keys.length > 0 && (
            <div className="mt-4 flex items-center gap-2 text-xs text-[oklch(0.42_0.015_55)]">
              <Link to="/playground" className="underline-offset-4 hover:underline">
                Go to Playground <span aria-hidden="true">→</span> key prefilled
              </Link>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{keys.length} masked</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
