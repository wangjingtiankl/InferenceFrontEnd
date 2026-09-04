import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { apiFetch, ApiError } from '@/lib/api'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { formatDateLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { BlueprintGrid, BlueprintGridCell } from '@/components/blueprint/BlueprintGrid'
import { TerminalCard, TerminalCardDark } from '@/components/blueprint/TerminalCard'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { PageHeader } from '@/components/PageHeader'
import { Eye, EyeOff } from '@/components/ui/icon'
import { useTranslation } from 'react-i18next'
import type { ApiKey, CreatedApiKey } from '@/types/api'

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return `${error.code}: ${error.message}`
  if (error instanceof Error) return error.message
  return String(error)
}

/**
 * 密钥管理（创建 / 列表 / 吊销）。`embedded` 时省略 PageHeader 并压缩纵向间距，
 * 供演练场「密钥」页签内嵌复用 — 密钥管理只有这一份实现。
 */
export function ApiKeys({ embedded = false }: { embedded?: boolean } = {}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [lastKey, setLastKey] = useState<string | null>(null)
  const [savedAck, setSavedAck] = useState(false)
  const [copied, setCopied] = useState(false)
  const [copiedPrefix, setCopiedPrefix] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [revokeErr, setRevokeErr] = useState<string | null>(null)
  const [confirmRevoke, setConfirmRevoke] = useState<ApiKey | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'name'>('newest')
  const [storedKey, setStoredKey] = useState<string | null>(null)
  const [visible, setVisible] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!activeOrgId) return
    const v = getStoredApiKey(activeOrgId)
    setStoredKey(v)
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
        if (activeOrgId) {
          setStoredApiKey(activeOrgId, key)
          setStoredKey(key)
        }
        toast({ variant: 'success', title: t('keys.apiKeyCreatedTitle'), description: t('keys.apiKeyCreatedDesc') })
      } else {
        toast({ variant: 'success', title: t('keys.apiKeyCreatedTitle') })
      }
      setErr(null)
      void qc.invalidateQueries({ queryKey: ['api-keys', activeOrgId] })
      const ret = searchParams.get('return')
      if (ret) {
        let safe = false
        let decodedTarget: string | null = null
        try {
          const decoded = decodeURIComponent(ret)
          const isInternalPath =
            decoded.startsWith('/') &&
            !decoded.startsWith('//') &&
            !decoded.includes('\\') &&
            !decoded.includes('\0')
          if (isInternalPath) {
            // Validate via URL parsing against dummy origin to reject protocol/host tricks; allow : for query values like ?filter=state:running
            const url = new URL(decoded, 'http://dummy.local')
            safe = url.host === 'dummy.local' && url.pathname.startsWith('/')
            if (safe) decodedTarget = decoded
          }
        } catch {
          safe = false
          decodedTarget = null
        }
        if (safe && decodedTarget) navigate(decodedTarget, { replace: true })
      }
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : t('keys.failedToCreate')
      setErr(msg)
      toast({ variant: 'error', title: t('keys.failedToCreate'), description: msg })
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
      toast({ variant: 'success', title: t('keys.keyRevokedTitle'), description: t('keys.keyRevokedDesc', { name: revokedName }) })
    },
    onError: (e) => {
      const msg = e instanceof ApiError ? `${e.code}: ${e.message}` : e instanceof Error ? e.message : t('keys.failedToRevoke')
      setRevokeErr(msg)
      toast({ variant: 'error', title: t('keys.revokeFailedTitle'), description: msg })
    },
  })

  if (!activeOrgId) {
    return (
      <div className="overflow-hidden border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
        <div role="alert" className="font-mono text-xs tabular-nums text-enterprise-subtle">
          {t('keys.selectOrgToManage')}
        </div>
        <p className="mt-2 font-mono text-xs tabular-nums text-enterprise-muted">{t('keys.chooseOrg')}</p>
      </div>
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
    toast({ variant: 'success', title: t('common.copied') })
    setTimeout(() => setCopied(false), 2000)
  }

  const handleCopyPrefix = async (prefix: string) => {
    try {
      await navigator.clipboard.writeText(prefix)
      setCopiedPrefix(prefix)
      toast({ variant: 'success', title: t('keys.prefixCopiedTitle'), description: prefix })
      setTimeout(() => setCopiedPrefix(null), 1500)
    } catch {
      // ignore
    }
  }

  const handleCopyStored = async () => {
    if (!storedKey) return
    await navigator.clipboard.writeText(storedKey)
    toast({ variant: 'success', title: t('keys.storedKeyCopiedTitle') })
  }

  const handleCreateSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isNameEmpty || isDuplicate || create.isPending) return
    create.mutate()
  }

  const sortedCount = filtered.length

  return (
    <div className={embedded ? 'space-y-4' : 'space-y-6'}>
      {!embedded ? (
        <PageHeader
          titleKey="keys.title"
          descriptionKey="keys.description"
        />
      ) : null}
      <div className="space-y-1">
        {storedKey ? (
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-enterprise-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" />
              {t('keys.storedForOrg')} <span className="font-medium tabular-nums text-enterprise-text">{storedKey.slice(0, 12)}…</span>
            </span>
            <Button size="sm" variant="outline" onClick={handleCopyStored} className="h-6 px-2 font-mono text-xs tabular-nums">
              {t('keys.copyStored')}
            </Button>
            <Link to="/playground" className="underline-offset-4 hover:underline hover:text-enterprise-text">{t('keys.goToPlayground')}</Link>
          </div>
        ) : (
          <p className="font-mono text-xs tabular-nums text-enterprise-muted">{t('keys.noStoredKey')}</p>
        )}
      </div>

      {/* Create — light TerminalCard */}
      <TerminalCard title={t('keys.createTitle')} subtitle={t('keys.createSubtitle')} padded={true}>
        <form onSubmit={handleCreateSubmit} className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="apikey-name" className="font-mono text-xs tabular-nums tracking-wide">{t('keys.nameLabel')}</Label>
              <Input
                id="apikey-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('keys.namePlaceholder')}
                maxLength={64}
                aria-describedby={isDuplicate ? 'apikey-name-duplicate' : undefined}
                className="font-mono text-xs tabular-nums"
              />
              {isDuplicate && (
                <p id="apikey-name-duplicate" role="alert" className="font-mono text-xs tabular-nums text-enterprise-indigo">
                  {t('keys.nameDuplicate')}
                </p>
              )}
              <p className="font-mono text-xs tabular-nums text-enterprise-muted">
                {t('keys.nameHint')}
              </p>
            </div>
            <div className="flex items-end">
              <Button type="submit" loading={create.isPending} disabled={isNameEmpty || isDuplicate}>
                {t('keys.create')}
              </Button>
            </div>
          </div>
        </form>

        {lastKey && (
          <div className="mt-4 overflow-hidden border border-enterprise-border bg-enterprise-surface">
            <div className="border-b border-enterprise-border bg-[#6366F1]/5 px-3 py-2 font-mono text-xs tabular-nums font-semibold text-enterprise-indigo">{t('keys.copyNow')}</div>
            <div className="p-3">
              <div className="flex flex-wrap items-center gap-2">
                <code title={lastKey} className="flex-1 min-w-0 break-all border border-enterprise-border bg-enterprise-raised px-2 py-2 font-mono text-xs tabular-nums text-enterprise-text">
                  {lastKey}
                </code>
                <Button size="default" variant="outline" onClick={handleCopy} className="font-mono text-xs tabular-nums">
                  {copied ? t('common.copied') : t('common.copy')}
                </Button>
                <Link to="/playground" className="font-mono text-xs tabular-nums underline-offset-4 hover:underline text-enterprise-subtle">
                  {t('keys.goToPlayground')}
                </Link>
              </div>
              <span aria-live="polite" className="sr-only">
                {copied ? t('keys.keyCopiedAria') : ''}
              </span>
              <label className="mt-3 flex items-start gap-2 border border-enterprise-border bg-enterprise-surface p-2.5">
                <input
                  type="checkbox"
                  checked={savedAck}
                  onChange={(e) => setSavedAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 border border-enterprise-border text-enterprise-indigo focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
                />
                <span className="font-mono text-xs tabular-nums leading-4 text-enterprise-text">
                  {t('keys.haveSaved')}
                  <span className="block font-mono text-xs tabular-nums font-normal text-enterprise-muted">{t('keys.willNotSeeAgain')}</span>
                </span>
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!savedAck}
                  onClick={() => {
                    setLastKey(null)
                    setSavedAck(false)
                    toast({ variant: 'info', title: t('keys.keyDismissedTitle'), description: t('keys.keyDismissedDesc') })
                  }}
                >
                  {t('keys.savedDismiss')}
                </Button>
                <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('keys.requiresCheckbox')}</span>
              </div>
            </div>
          </div>
        )}

        {err && (
          <div role="alert" className="mt-3 border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs tabular-nums break-words text-enterprise-danger">
            {err}
          </div>
        )}
      </TerminalCard>

      {/* List — NumberedRow/PricingRow grid inside BlueprintGrid gap-px bg-enterprise-border */}
      <BlueprintGrid className="gap-px bg-enterprise-border">
        <BlueprintGridCell className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-xs font-medium tabular-nums tracking-wide text-enterprise-text">{t('keys.listTitle')}</h2>
              <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('keys.maskedHint', { count: keys.length })}</span>
              <span className="font-mono text-xs tabular-nums text-enterprise-muted">{t('keys.routePath')}</span>
            </div>
            <div className="flex gap-2">
              <Input
                placeholder={t('keys.filterPlaceholder')}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="h-8 w-40 font-mono text-xs tabular-nums"
              />
              <Select
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="h-8 w-28 font-mono text-xs tabular-nums"
              >
                <option value="newest">{t('keys.sortNewest')}</option>
                <option value="oldest">{t('keys.sortOldest')}</option>
                <option value="name">{t('keys.sortName')}</option>
              </Select>
            </div>
          </div>

          {list.isLoading ? (
            <div className="p-4 font-mono text-xs tabular-nums text-enterprise-muted">{t('common.loading')}</div>
          ) : list.isError ? (
            <div className="p-4">
              <div role="alert" className="border border-[#ef4444]/20 bg-[#ef4444]/10 p-3 font-mono text-xs tabular-nums break-words text-enterprise-danger">
                {t('common.error')}: {errorMessage(list.error)}
              </div>
              <Button variant="outline" size="sm" className="mt-2" onClick={() => void list.refetch()}>{t('common.retry')}</Button>
            </div>
          ) : keys.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 border border-dashed border-enterprise-border bg-enterprise-bg p-6 text-center">
              <p className="font-mono text-xs tabular-nums text-enterprise-muted">
                {t('keys.noKeysYet')} <span className="font-mono tabular-nums">sk-…</span>
              </p>
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                onClick={() => document.getElementById('apikey-name')?.focus()}
              >
                {t('keys.createApiKey')}
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="p-4 font-mono text-xs tabular-nums text-enterprise-muted">{t('keys.noMatchesFor', { q })}</p>
          ) : (
            <div className="divide-y divide-enterprise-border">
              {filtered.map((k, idx) => {
                const num = String(idx + 1).padStart(2, '0')
                const prefix = k.prefix ?? 'sk-…'
                const created = (() => {
                  try { return formatDateLocale(k.createdAt, locale) } catch { return k.createdAt }
                })()
                const isVisible = !!visible[k.id]
                const masked = prefix.startsWith('sk-') && prefix.length >= 7 ? `sk-****${prefix.slice(-4)}` : prefix
                const display = isVisible ? prefix : masked
                return (
                  <NumberedRow
                    key={k.id}
                    num={num}
                    title={k.name}
                    description={`${display} · ${created} · ${k.id.slice(0, 8)}`}
                    className="bg-enterprise-surface hover:bg-enterprise-raised"
                  >
                    <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 border border-enterprise-border bg-enterprise-raised px-2 py-1 font-mono text-xs tabular-nums text-enterprise-text">
                        <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" />
                        {display}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={isVisible ? t('keys.hideKeyAria') : t('keys.showKeyAria')}
                        title={isVisible ? t('keys.hide') : t('keys.show')}
                        onClick={() => setVisible((prev) => ({ ...prev, [k.id]: !prev[k.id] }))}
                        className="h-7 w-7 p-0 font-mono text-xs tabular-nums"
                      >
                        {isVisible ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyPrefix(prefix)}
                        className="h-7 font-mono text-xs tabular-nums"
                      >
                        {copiedPrefix === prefix ? t('common.copied') : t('common.copy')}
                      </Button>
                      <span className="flex flex-wrap gap-1">
                        {k.scopes?.length ? (
                          k.scopes.map((s) => (
                            <Badge key={s} variant="secondary" className="font-mono text-[12px] tabular-nums">
                              {s}
                            </Badge>
                          ))
                        ) : (
                          <Badge variant="outline" className="font-mono text-[12px] tabular-nums">{t('keys.active')}</Badge>
                        )}
                      </span>
                      <Button variant="outline" size="sm" onClick={() => { setRevokeId(k.id); setRevokeErr(null); setConfirmRevoke(k) }} className="font-mono text-xs tabular-nums">
                        {t('keys.revoke')}
                      </Button>
                    </div>
                    {revokeErr && revokeId === k.id ? (
                      <p className="font-mono text-[12px] tabular-nums break-words text-enterprise-danger" role="alert">
                        {revokeErr}
                      </p>
                    ) : null}
                  </NumberedRow>
                )
              })}
            </div>
          )}

          {/* footer mono count */}
          <div className="border-t border-enterprise-border bg-enterprise-surface px-4 py-2.5 font-mono text-xs tabular-nums text-enterprise-muted">
            {t('keys.footer', { total: keys.length, visible: sortedCount })}
          </div>

          {keys.length > 0 && (
            <div className="border-t border-enterprise-border p-3 bg-enterprise-surface">
              <TerminalCardDark className="p-0 overflow-hidden">
                <div className="border-b border-enterprise-border px-3 py-2 font-mono text-xs tabular-nums text-enterprise-muted">{t('common.rawPayload')}</div>
                <div className="p-3">
                  <JsonViewer data={list.data} title={t('keys.rawResponse')} defaultCollapsed variant="reference" />
                </div>
              </TerminalCardDark>
            </div>
          )}
        </BlueprintGridCell>
      </BlueprintGrid>

      <ConfirmDialog
        open={!!confirmRevoke}
        onOpenChange={(open) => {
          if (!open) {
            setConfirmRevoke(null)
            setRevokeId(null)
          }
        }}
        title={t('keys.revokeTitle')}
        description={t('keys.revokeDesc', { name: confirmRevoke?.name ?? '', prefix: confirmRevoke?.prefix ?? 'sk-…' })}
        confirmText={t('keys.revokeKey')}
        cancelText={t('common.cancel')}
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
