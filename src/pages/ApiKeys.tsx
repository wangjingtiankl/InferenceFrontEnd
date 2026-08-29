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
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import type { ApiKey, CreatedApiKey } from '@/types/api'

type KeysResponse =
  | { keys: ApiKey[] }
  | { data: ApiKey[] }
  | { data: { keys: ApiKey[] } }
  | ApiKey[]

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
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [lastKey, setLastKey] = useState<string | null>(null)
  const [savedAck, setSavedAck] = useState(false)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [revokeErr, setRevokeErr] = useState<string | null>(null)
  const [confirmRevoke, setConfirmRevoke] = useState<ApiKey | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'name'>('newest')

  useEffect(() => {
    if (!activeOrgId) return
    void getStoredApiKey(activeOrgId)
  }, [activeOrgId])

  const list = useQuery({
    queryKey: ['api-keys', activeOrgId],
    queryFn: () => apiFetch<ApiKey[]>('/api-keys', { orgId: activeOrgId ?? undefined }),
    enabled: !!activeOrgId,
  })

  const trimmed = name.trim()
  const keys = (list.data ?? []) as ApiKey[]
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
      const rawKey = (data as unknown as Record<string, unknown>)?.key as string | undefined
      const key = typeof rawKey === 'string' && rawKey.startsWith('sk-') ? rawKey : null
      if (key) {
        setLastKey(key)
        setSavedAck(false)
        setCopied(false)
        if (activeOrgId) setStoredApiKey(activeOrgId, key)
        toast({ variant: 'success', title: 'API key created', description: 'Copy it now — it will not be shown again.' })
      } else {
        toast({ variant: 'success', title: 'API key created' })
      }
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['api-keys', activeOrgId] })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed to create key'
      setErr(msg)
      toast({ variant: 'error', title: 'Failed to create key', description: msg })
    },
  })

  const revoke = useMutation({
    mutationFn: (id: string) => apiFetch<unknown>('/api-keys/' + id, { method: 'DELETE', orgId: activeOrgId ?? undefined }),
    onSuccess: (_data, id) => {
      setRevokeId(null)
      setRevokeErr(null)
      setConfirmRevoke(null)
      void qc.invalidateQueries({ queryKey: ['api-keys', activeOrgId] })
      const revokedName = keys.find((k) => k.id === id)?.name ?? id.slice(0, 8)
      toast({ variant: 'success', title: 'Key revoked', description: `${revokedName} revoked — gateway will reject it immediately.` })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : 'Failed to revoke key'
      setRevokeErr(msg)
      toast({ variant: 'error', title: 'Revoke failed', description: msg })
    },
  })

  if (!activeOrgId) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div role="alert" className="flex items-center gap-2 text-sm text-ink-subtle">
            Select an organization to manage API keys.
          </div>
          <p className="mt-2 text-xs text-ink-muted">Choose an org to view and create gateway keys.</p>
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
    toast({ variant: 'success', title: 'Copied to clipboard' })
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
        <h1 className="font-serif text-2xl font-bold tracking-tight text-ink">密钥 API Keys</h1>
        <p className="text-sm text-ink-muted max-w-[65ch]">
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
                  <p id="apikey-name-duplicate" role="alert" className="text-xs text-clay">
                    Name already exists — choose a unique name
                  </p>
                )}
                <p className="text-xs text-ink-muted">
                  Name is for you only — not the token. Scopes default to inference; manage per-key below.
                </p>
              </div>
              <div className="flex items-end">
                <Button type="submit" loading={create.isPending} disabled={isNameEmpty || isDuplicate}>
                  Create
                </Button>
              </div>
            </div>
          </form>

          {lastKey && (
            <div className="rounded-xl bg-clay/5 p-3 border border-clay/20">
              <div className="text-xs font-semibold text-clay">Copy now — shown once. This key will not be displayed again.</div>
              <div className="mt-2 flex items-center gap-2 flex-wrap">
                <code
                  title={lastKey}
                  className="flex-1 min-w-0 break-all font-mono text-xs text-ink bg-white rounded-lg p-2 border border-clay/20"
                >
                  {lastKey}
                </code>
                <Button size="default" variant="outline" onClick={handleCopy}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Link to="/playground" className="text-xs underline-offset-4 hover:underline text-ink-subtle">
                  Go to Playground <span aria-hidden="true">→</span> key prefilled
                </Link>
              </div>
              <span aria-live="polite" className="sr-only">
                {copied ? 'Key copied to clipboard' : ''}
              </span>
              <label className="mt-3 flex items-start gap-2 rounded-lg border border-clay/20 bg-white p-2.5">
                <input
                  type="checkbox"
                  checked={savedAck}
                  onChange={(e) => setSavedAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded-md border border-line text-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay"
                />
                <span className="text-xs leading-4 text-ink">
                  I have saved this key in a secure location
                  <span className="block text-xs font-normal text-ink-muted">You will not see it again. Dismissing clears it from this view.</span>
                </span>
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="default"
                  disabled={!savedAck}
                  onClick={() => {
                    setLastKey(null)
                    setSavedAck(false)
                    toast({ variant: 'info', title: 'Key dismissed', description: 'Stored locally for Playground via this browser.' })
                  }}
                >
                  I saved it — dismiss
                </Button>
                <span className="text-xs text-ink-muted">Requires checkbox — prevents accidental loss.</span>
              </div>
              <p className="mt-2 text-xs leading-4 text-clay">Stored securely for Playground. Keep it secret.</p>
            </div>
          )}

          {err && (
            <div role="alert" className="rounded-lg bg-destructive/5 border border-destructive/20 p-3 text-sm text-destructive">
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
            <Badge variant="outline" aria-busy="true" aria-label="Loading keys" className="motion-safe:animate-pulse motion-reduce:animate-none font-mono text-xs">
              Loading…
            </Badge>
          ) : list.isError ? (
            <div role="alert" className="rounded-lg bg-destructive/5 border border-destructive/20 p-3 text-sm text-destructive">
              <p className="font-mono text-xs break-words">{errorMessage(list.error)}</p>
              <Button variant="outline" size="sm" className="mt-2" onClick={() => void list.refetch()}>
                Retry
              </Button>
            </div>
          ) : keys.length === 0 ? (
            <div className="text-sm text-ink-muted">
              No keys yet. Create one above — it will appear here as a masked prefix.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-xs text-ink-subtle">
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
                <p className="text-sm text-ink-muted">No matches for “{q}”.</p>
              ) : (
                <div className="space-y-2">
                  {filtered.map((k) => (
                    <div
                      key={k.id}
                      className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-white p-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="font-mono text-[10px] text-ink-subtle max-w-[14ch] truncate"
                            title={k.id}
                          >
                            {k.id}
                          </span>
                          <span
                            className="text-sm font-medium text-ink max-w-[20ch] truncate"
                            title={k.name}
                          >
                            {k.name}
                          </span>
                          <Badge variant="secondary">{k.prefix ?? 'sk-…'} masked</Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="font-mono text-xs text-ink-subtle"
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
                        <Button variant="outline" size="sm" onClick={() => { setRevokeId(k.id); setRevokeErr(null); setConfirmRevoke(k) }}>
                          Revoke
                        </Button>
                        {revokeErr && revokeId === k.id ? (
                          <p className="mt-1 font-mono text-[10px] break-words text-destructive" role="alert">
                            {revokeErr}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {import.meta.env.DEV && keys.length > 0 && (
            <div className="mt-4">
              <JsonViewer data={list.data} title="Raw response" defaultCollapsed variant="reference" />
            </div>
          )}
          {!import.meta.env.DEV && keys.length > 0 && (
            <div className="mt-4 flex items-center gap-2 text-xs text-ink-subtle">
              <Link to="/playground" className="underline-offset-4 hover:underline">
                Go to Playground <span aria-hidden="true">→</span> key prefilled
              </Link>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{keys.length} masked</span>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!confirmRevoke}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmRevoke(null)
            setRevokeId(null)
          }
        }}
        title="Revoke API key?"
        description={`Revoke "${confirmRevoke?.name ?? ''}" (${confirmRevoke?.prefix ?? 'sk-…'})? Gateway requests using this key will fail immediately with 401. This cannot be undone — you will need to create a new key.`}
        confirmText="Revoke key"
        cancelText="Cancel"
        variant="destructive"
        loading={revoke.isPending}
        onConfirm={() => {
          if (confirmRevoke) revoke.mutate(confirmRevoke.id)
        }}
        onCancel={() => {
          setConfirmRevoke(null)
          setRevokeId(null)
        }}
      />
    </div>
  )
}
