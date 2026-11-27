import { useEffect, useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { apiKeysKeys, fetchApiKeys, createApiKey, createdSecret } from '@/lib/resources/apiKeys'
import { getStoredApiKey, setStoredApiKey } from '@/lib/utils'
import { copyText } from '@/lib/unwrap'
import { useOpenOn } from '@/lib/use-open-on'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/toast'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { TerminalCard } from '@/components/blueprint/TerminalCard'
import { ListError } from '@/components/ui/list-row'
import { PageHeader } from '@/components/PageHeader'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { KeyListSection } from './api-keys/KeyListSection'
import type { ApiKey } from '@/types/api'

/**
 * 密钥管理（创建 / 列表 / 吊销）。`embedded` 时省略 PageHeader 并压缩纵向间距，
 * 供演练场「密钥」页签内嵌复用 — 密钥管理只有这一份实现。
 */
export function ApiKeys({ embedded = false }: { embedded?: boolean } = {}) {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'keys.selectOrgToManage', descKey: 'keys.chooseOrg' })
  const qc = useQueryClient()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [lastKey, setLastKey] = useState<string | null>(null)
  const [savedAck, setSavedAck] = useState(false)
  const [copied, setCopied] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [storedKey, setStoredKey] = useState<string | null>(null)
  // 创建表单默认收起 — 空列表或 ?return= 深链（引导建钥）时自动展开
  const [formOpen, setFormOpen] = useState(() => !!searchParams.get('return'))

  useEffect(() => {
    if (!activeOrgId) return
    const v = getStoredApiKey(activeOrgId)
    // oxlint-disable-next-line react/set-state-in-effect -- localStorage is an external system; an effect is the documented way to sync it
    setStoredKey(v)
  }, [activeOrgId])

  const list = useOrgQuery(apiKeysKeys.list, (orgId) => fetchApiKeys(orgId))

  const trimmed = name.trim()
  const keys = (list.data ?? []) as ApiKey[]
  const isDuplicate = trimmed.length > 0 && keys.some((k) => k.name === trimmed)
  const isNameEmpty = !trimmed

  // 空列表自动展开创建面板，给出明显入口（canonical 列表为主区）
  // 空列表自动展开：按 React 的「来源变化时调整状态」写法在渲染期调整，同一次提交即展开（用户仍可手动收起）。
  const listEmpty = list.isSuccess && keys.length === 0
  useOpenOn(listEmpty, () => setFormOpen(true))

  // ?return= 深链在已挂载页面上变化时也要展开（组件随 searchParams 复用）
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is an external system; an effect is the documented way to sync it
    if (searchParams.get('return')) setFormOpen(true)
  }, [searchParams])

  const create = useOrgMutation(
    (orgId) => createApiKey(orgId, trimmed),
    {
      onSuccess: (data) => {
        // Create response is flat {key, keyId, keyPrefix, …} — plaintext shown once.
        const key = createdSecret(data)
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
          // gh #78: a create that answers without the secret is NOT a usable key —
          // the row exists but its plaintext is gone, so this must not read as success.
          toast({ variant: 'error', title: t('keys.secretMissingTitle'), description: t('keys.secretMissingDesc') })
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

  if (orgGuard.state !== 'ready') {
    const empty = orgGuard.node
    if (embedded) return <div className="space-y-4">{empty}</div>
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader titleKey="keys.title" descriptionKey="keys.description" />
          </div>
          {empty}
        </div>
      </BlueprintShell>
    )
  }

  // Single clipboard entry point (unwrap.copyText) — a copy the platform could
  // not perform (missing navigator.clipboard, rejected write) stays silent-safe:
  // no copied badge, no success toast, and never an unhandled rejection.
  const handleCopy = async () => {
    if (!lastKey) return
    if (!(await copyText(lastKey))) return
    setCopied(true)
    toast({ variant: 'success', title: t('common.copied') })
    setTimeout(() => setCopied(false), 2000)
  }

  const handleCopyStored = async () => {
    if (!storedKey) return
    if (!(await copyText(storedKey))) return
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
      <div className="border-b border-enterprise-border bg-enterprise-indigo/5 px-3 py-2 text-sm font-semibold tabular-nums text-enterprise-indigo">{t('keys.copyNow')}</div>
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
          <Link to="/playground" className="inline-flex min-h-7 items-center underline-offset-4 hover:underline hover:text-enterprise-text">{t('keys.goToPlayground')}</Link>
        </div>
      ) : (
        <p className="text-xs tabular-nums text-enterprise-muted">{t('keys.noStoredKey')}</p>
      )}
    </div>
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
          <KeyListSection keys={keys} list={list} storedKey={storedKey} onStoredKeyRevoked={() => setStoredKey(null)} onCreateClick={openCreateAndFocus} />
        </div>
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
              <h2 className="text-section text-enterprise-text">{t('keys.createTitle')}</h2>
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

        <KeyListSection keys={keys} list={list} storedKey={storedKey} onStoredKeyRevoked={() => setStoredKey(null)} onCreateClick={openCreateAndFocus} />
      </div>
    </BlueprintShell>
  )
}
