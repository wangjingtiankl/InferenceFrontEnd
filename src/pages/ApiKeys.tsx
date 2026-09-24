import { useEffect, useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { apiKeysKeys, fetchApiKeys, createApiKey, revokeApiKey } from '@/lib/resources/apiKeys'
import { getStoredApiKey, removeStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { formatDateLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { JsonViewer } from '@/components/JsonViewer'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { BlueprintShell, BlueprintGrid } from '@/components/blueprint'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { ListSkeleton, ListError, ListEmpty, EmptyState } from '@/components/ui/list-row'
import { PageHeader } from '@/components/PageHeader'
import { ChevronDown, Eye, EyeOff } from '@/components/ui/icon'
import { useTranslation } from 'react-i18next'
import type { ApiKey } from '@/types/api'

// scope 原始值 → i18n 标签（未知名称回退原串，不在 UI 里裸出后端枚举）
const SCOPE_LABEL_KEYS: Record<string, string> = {
  inference: 'keys.scope.inference',
}

/**
 * 密钥管理（创建 / 列表 / 吊销）。`embedded` 时省略 PageHeader 并压缩纵向间距，
 * 供演练场「密钥」页签内嵌复用 — 密钥管理只有这一份实现。
 */
export function ApiKeys({ embedded = false }: { embedded?: boolean } = {}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId, orgs, error: orgsError, refresh: refreshOrgs } = useOrg()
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
  // 创建表单默认收起 — 空列表或 ?return= 深链（引导建钥）时自动展开
  const [formOpen, setFormOpen] = useState(() => !!searchParams.get('return'))

  useEffect(() => {
    if (!activeOrgId) return
    const v = getStoredApiKey(activeOrgId)
    setStoredKey(v)
  }, [activeOrgId])

  const list = useOrgQuery(apiKeysKeys.list, (orgId) => fetchApiKeys(orgId))

  const trimmed = name.trim()
  const keys = (list.data ?? []) as ApiKey[]
  const isDuplicate = trimmed.length > 0 && keys.some((k) => k.name === trimmed)
  const isNameEmpty = !trimmed

  // 空列表自动展开创建面板，给出明显入口（canonical 列表为主区）
  useEffect(() => {
    if (list.isSuccess && keys.length === 0) setFormOpen(true)
  }, [list.isSuccess, keys.length])

  // ?return= 深链在已挂载页面上变化时也要展开（组件随 searchParams 复用）
  useEffect(() => {
    if (searchParams.get('return')) setFormOpen(true)
  }, [searchParams])

  const create = useOrgMutation(
    (orgId) => createApiKey(orgId, trimmed),
    {
      onSuccess: (data) => {
        // Create response is flat {key, keyId, keyPrefix, …} — plaintext shown once.
        const rawKey = data?.key as string | undefined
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
        setFormOpen(false)
        void qc.invalidateQueries({ queryKey: apiKeysKeys.all(activeOrgId) })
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
        const msg = formatApiError(e, t('keys.failedToCreate'))
        setErr(msg)
        toast({ variant: 'error', title: t('keys.failedToCreate'), description: msg })
      },
    },
  )

  const revoke = useOrgMutation(
    (orgId, id: string) => revokeApiKey(orgId, id),
    {
      onSuccess: (_data, id) => {
        setRevokeId(null)
        setRevokeErr(null)
        setConfirmRevoke(null)
        void qc.invalidateQueries({ queryKey: apiKeysKeys.all(activeOrgId) })
        // If the revoked key is the one stored for this org, drop the local
        // slot too — otherwise Playground keeps sending a dead credential.
        const revokedPrefix = keys.find((k) => k.id === id)?.prefix
        if (activeOrgId && revokedPrefix && storedKey?.startsWith(revokedPrefix)) {
          removeStoredApiKey(activeOrgId)
          setStoredKey(null)
        }
        const revokedName = keys.find((k) => k.id === id)?.name ?? id.slice(0, 8)
        toast({ variant: 'success', title: t('keys.keyRevokedTitle'), description: t('keys.keyRevokedDesc', { name: revokedName }) })
      },
      onError: (e) => {
        const msg = formatApiError(e, t('keys.failedToRevoke'))
        setRevokeErr(msg)
        toast({ variant: 'error', title: t('keys.revokeFailedTitle'), description: msg })
      },
    },
  )

  // Org list fetch failed with nothing usable cached — retry before any
  // org-scoped content; a stale-but-usable orgs list is not blocked.
  if (!activeOrgId || (orgsError && orgs.length === 0)) {
    const empty = orgsError ? (
      <ListError message={orgsError} onRetry={refreshOrgs} />
    ) : (
      <EmptyState
        illustration="generic"
        title={t('keys.selectOrgToManage')}
        description={t('keys.chooseOrg')}
        action={
          <Button
            type="button"
            variant="outline"
            className="min-h-9 rounded-full px-4 text-xs font-medium"
            onClick={() => window.dispatchEvent(new CustomEvent('togence:open-org-picker'))}
          >
            {t('common.selectOrg')}
          </Button>
        }
      />
    )
    if (embedded) return <div className="space-y-4">{empty}</div>
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader titleKey="keys.title" descriptionKey="keys.description" />
          </div>
          <div className="p-4">{empty}</div>
        </div>
      </BlueprintShell>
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

  const openCreateAndFocus = () => {
    setFormOpen(true)
    requestAnimationFrame(() => document.getElementById('apikey-name')?.focus())
  }

  const sortedCount = filtered.length

  // ── shared fragments (embedded / standalone) ─────────────────────────────
  const createForm = (
    <form onSubmit={handleCreateSubmit} className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="apikey-name" className="text-xs tabular-nums tracking-wide">{t('keys.nameLabel')}</Label>
          <Input
            id="apikey-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('keys.namePlaceholder')}
            maxLength={64}
            aria-invalid={isDuplicate}
            aria-describedby={isDuplicate ? 'apikey-name-duplicate' : 'apikey-name-hint'}
            className="text-xs tabular-nums"
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" loading={create.isPending} disabled={isNameEmpty || isDuplicate}>
            {t('keys.create')}
          </Button>
        </div>
      </div>
      {isDuplicate && (
        <p id="apikey-name-duplicate" role="alert" className="text-xs tabular-nums text-enterprise-indigo">
          {t('keys.nameDuplicate')}
        </p>
      )}
      <p id="apikey-name-hint" className="text-xs tabular-nums text-enterprise-muted">
        {t('keys.nameHint')}
      </p>
      {err && <ListError message={err} />}
    </form>
  )

  // One-time plaintext reveal — deliberate flow, kept visible outside the
  // collapsible create panel so dismissing the form never hides the secret.
  const secretPanel = lastKey ? (
    <div className="overflow-hidden border border-enterprise-border bg-enterprise-surface">
      <div className="border-b border-enterprise-border bg-[#6366F1]/5 px-3 py-2 text-sm font-semibold tabular-nums text-enterprise-indigo">{t('keys.copyNow')}</div>
      <div className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <code title={lastKey} className="flex-1 min-w-0 break-all border border-enterprise-border bg-enterprise-raised px-2 py-2 font-mono text-xs tabular-nums text-enterprise-text">
            {lastKey}
          </code>
          <Button size="default" variant="outline" onClick={handleCopy} className="text-xs tabular-nums">
            {copied ? t('common.copied') : t('common.copy')}
          </Button>
          <Link to="/playground" className="text-xs tabular-nums underline-offset-4 hover:underline text-enterprise-subtle">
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
          <span className="text-xs tabular-nums leading-4 text-enterprise-text">
            {t('keys.haveSaved')}
            <span className="block text-xs tabular-nums font-normal text-enterprise-muted">{t('keys.willNotSeeAgain')}</span>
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
          <span className="text-xs tabular-nums text-enterprise-muted">{t('keys.requiresCheckbox')}</span>
        </div>
      </div>
    </div>
  ) : null

  const storedLine = (
    <div className="space-y-1">
      {storedKey ? (
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-enterprise-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-enterprise-indigo" aria-hidden="true" />
            {t('keys.storedForOrg')} <span className="font-mono font-medium tabular-nums text-enterprise-text">{storedKey.slice(0, 12)}…</span>
          </span>
          <Button size="sm" variant="outline" onClick={handleCopyStored} className="h-6 px-2 text-xs tabular-nums">
            {t('keys.copyStored')}
          </Button>
          <Link to="/playground" className="underline-offset-4 hover:underline hover:text-enterprise-text">{t('keys.goToPlayground')}</Link>
        </div>
      ) : (
        <p className="text-xs tabular-nums text-enterprise-muted">{t('keys.noStoredKey')}</p>
      )}
    </div>
  )

  const listSection = (
    <>
      {/* section header — title + muted count + filter/sort */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold tabular-nums tracking-wide text-enterprise-text">{t('keys.listTitle')}</h2>
          <span className="text-xs tabular-nums text-enterprise-muted">{t('keys.footer', { total: keys.length, visible: sortedCount })}</span>
          <span className="text-xs tabular-nums text-enterprise-muted">{t('keys.maskedHint')}</span>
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
            className="h-8 w-28 text-xs tabular-nums"
          >
            <option value="newest">{t('keys.sortNewest')}</option>
            <option value="oldest">{t('keys.sortOldest')}</option>
            <option value="name">{t('keys.sortName')}</option>
          </Select>
        </div>
      </div>

      {list.isLoading ? (
        <div className="p-4">
          <ListSkeleton count={3} />
        </div>
      ) : list.isError ? (
        <div className="p-4">
          <ListError message={formatApiError(list.error, t('common.error'))} onRetry={() => void list.refetch()} />
        </div>
      ) : keys.length === 0 ? (
        <div className="p-4">
          <EmptyState
            illustration="generic"
            title={t('keys.noKeysYet')}
            action={
              <Button size="sm" variant="outline" className="rounded-full" onClick={openCreateAndFocus}>
                {t('keys.createApiKey')}
              </Button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-4">
          <ListEmpty variant="filtered" title={t('keys.noMatchesFor', { q })} onClearFilters={() => setQ('')} />
        </div>
      ) : (
        <BlueprintGrid cols={1} className="gap-px bg-enterprise-border motion-list">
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
                    className="h-7 w-7 p-0 text-xs tabular-nums"
                  >
                    {isVisible ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyPrefix(prefix)}
                    className="h-7 text-xs tabular-nums"
                  >
                    {copiedPrefix === prefix ? t('common.copied') : t('common.copy')}
                  </Button>
                  <span className="flex flex-wrap gap-1">
                    {k.scopes?.length ? (
                      k.scopes.map((s) => (
                        <Badge key={s} variant="outline" className="font-mono text-[12px] tabular-nums">
                          {SCOPE_LABEL_KEYS[s] ? t(SCOPE_LABEL_KEYS[s] as string) : s}
                        </Badge>
                      ))
                    ) : (
                      <Badge variant="outline" className="font-mono text-[12px] tabular-nums">{t('keys.active')}</Badge>
                    )}
                  </span>
                  <Button variant="destructive" size="sm" onClick={() => { setRevokeId(k.id); setRevokeErr(null); setConfirmRevoke(k) }} className="text-xs tabular-nums">
                    {t('keys.revoke')}
                  </Button>
                </div>
                {revokeErr && revokeId === k.id ? (
                  <ListError message={revokeErr} className="mt-2" />
                ) : null}
              </NumberedRow>
            )
          })}
        </BlueprintGrid>
      )}

      {keys.length > 0 && (
        <div className="border-t border-enterprise-border bg-enterprise-surface p-4">
          <JsonViewer data={list.data} title={t('keys.rawResponse')} defaultCollapsed variant="reference" />
        </div>
      )}
    </>
  )

  const revokeDialog = (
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
  )

  if (embedded) {
    return (
      <div className="space-y-4">
        {storedLine}
        <TerminalCard title={t('keys.createTitle')} subtitle={t('keys.createSubtitle')} padded={true}>
          {createForm}
          {secretPanel ? <div className="mt-4">{secretPanel}</div> : null}
        </TerminalCard>
        <div className="overflow-hidden border border-enterprise-border bg-enterprise-surface">
          {listSection}
        </div>
        {revokeDialog}
      </div>
    )
  }

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + count + create CTA */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="keys.title"
            descriptionKey="keys.description"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {t('keys.count', { count: keys.length })}
                </Badge>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setFormOpen((v) => !v)}
                  aria-expanded={formOpen}
                  aria-controls="apikeys-create-panel"
                  className="shrink-0 gap-1.5"
                >
                  {formOpen ? t('keys.createCollapse') : t('keys.createApiKey')}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
              </>
            }
          />
        </div>

        {/* create form — collapsible panel；自动展开条件 = 空列表或 ?return= 深链 */}
        {formOpen ? (
          <div id="apikeys-create-panel" className="border-b border-enterprise-border bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('keys.createTitle')}</h2>
              <p className="text-xs tabular-nums text-enterprise-muted">{t('keys.createSubtitle')}</p>
            </div>
            <div className="mt-4">{createForm}</div>
          </div>
        ) : null}

        {/* one-time secret reveal — stays visible after the form collapses */}
        {secretPanel ? (
          <div className="border-b border-enterprise-border bg-enterprise-surface p-4">
            {secretPanel}
          </div>
        ) : null}

        {/* stored-key status strip */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
          {storedLine}
        </div>

        {listSection}
      </div>
      {revokeDialog}
    </BlueprintShell>
  )
}
