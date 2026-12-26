import { useState } from 'react'
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { formatApiError } from '@/lib/api'
import { useOrgMutation } from '@/lib/queries'
import { apiKeysKeys, revokeApiKey, rotateApiKey, createdSecret } from '@/lib/resources/apiKeys'
import { removeStoredApiKey } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Eye, EyeOff } from 'lucide-react'
import { ListError, ListSkeleton, ListEmpty, EmptyState } from '@/components/ui/list-row'
import { NumberedRow } from '@/components/blueprint/NumberedRow'
import { BlueprintGrid } from '@/components/blueprint/BlueprintGrid'
import { JsonViewer } from '@/components/JsonViewer'
import { ConfirmDialog, CONFIRM_TOKEN } from '@/components/ui/confirm-dialog'
import { useToast } from '@/components/ui/toast'
import { useTranslation } from 'react-i18next'
import { useLocale } from '@/stores/locale'
import { copyText, formatDateLocale } from '@/lib/unwrap'
import type { ApiKey } from '@/types/api'

const SCOPE_LABEL_KEYS: Record<string, string> = {
  inference: 'keys.scope.inference',
  '**': 'keys.scope.all',
  '*': 'keys.scope.all',
}

export function KeyListSection({
  keys,
  list,
  storedKey,
  onStoredKeyRevoked,
  onCreateClick,
  onRotated,
}: {
  keys: ApiKey[]
  list: UseQueryResult<ApiKey[], Error>
  storedKey: string | null
  onStoredKeyRevoked: () => void
  onCreateClick: () => void
  onRotated: (secret: string, wasStored: boolean) => void
}) {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [copiedPrefix, setCopiedPrefix] = useState<string | null>(null)
  const [revokeId, setRevokeId] = useState<string | null>(null)
  const [revokeErr, setRevokeErr] = useState<string | null>(null)
  const [confirmRevoke, setConfirmRevoke] = useState<ApiKey | null>(null)
  const [confirmRotate, setConfirmRotate] = useState<ApiKey | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'newest' | 'oldest' | 'name'>('newest')
  const [visible, setVisible] = useState<Record<string, boolean>>({})

  const revoke = useOrgMutation(
    (orgId, id: string) => revokeApiKey(orgId, id),
    {
      onSuccess: (_data, id) => {
        setRevokeId(null)
        setRevokeErr(null)
        setConfirmRevoke(null)
        void qc.invalidateQueries({ queryKey: apiKeysKeys.all(activeOrgId) })
        const revokedPrefix = keys.find((k) => k.id === id)?.keyPrefix
        if (activeOrgId && revokedPrefix && storedKey?.startsWith(revokedPrefix)) {
          removeStoredApiKey(activeOrgId)
          onStoredKeyRevoked()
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

  const rotate = useOrgMutation(
    (orgId, id: string) => rotateApiKey(orgId, id),
    {
      onSuccess: (data, id) => {
        setConfirmRotate(null)
        void qc.invalidateQueries({ queryKey: apiKeysKeys.all(activeOrgId) })
        const rotated = keys.find((k) => k.id === id)
        const secret = createdSecret(data)
        if (secret) {
          const wasStored = !!storedKey && !!rotated && storedKey.startsWith(rotated.keyPrefix)
          onRotated(secret, wasStored)
          toast({
            variant: 'success',
            title: t('keys.keyRotatedTitle'),
            description: t('keys.keyRotatedDesc', { name: rotated?.name ?? id.slice(0, 8) }),
          })
        } else {
          toast({ variant: 'error', title: t('keys.secretMissingTitle'), description: t('keys.secretMissingDesc') })
        }
      },
      onError: (e) => {
        const msg = formatApiError(e, t('keys.failedToRotate'))
        toast({ variant: 'error', title: t('keys.rotateFailedTitle'), description: msg })
      },
    },
  )

  const filtered = (() => {
    const out = [...keys].filter(
      (k) => !q || k.name.toLowerCase().includes(q.toLowerCase()) || k.keyPrefix.toLowerCase().includes(q.toLowerCase()),
    )
    out.sort((a, b) => {
      if (sort === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      if (sort === 'oldest') return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      return a.name.localeCompare(b.name)
    })
    return out
  })()

  const handleCopyPrefix = async (prefix: string) => {
    if (!(await copyText(prefix))) return
    setCopiedPrefix(prefix)
    toast({ variant: 'success', title: t('keys.prefixCopiedTitle'), description: prefix })
    setTimeout(() => setCopiedPrefix(null), 1500)
  }

  const sortedCount = filtered.length
  const showDebugRaw = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1'

  const listSection = (
    <>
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
              <Button size="sm" variant="outline" className="rounded-full" onClick={onCreateClick}>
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
            const prefix = k.keyPrefix
            const created = (() => {
              try { return formatDateLocale(k.createdAt, locale) } catch { return k.createdAt }
            })()
            const isVisible = !!visible[k.id]
            const masked = prefix.length >= 7 ? `${prefix.slice(0, 3)}****${prefix.slice(-4)}` : prefix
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
                    aria-pressed={isVisible}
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
                  <Button variant="outline" size="sm" onClick={() => setConfirmRotate(k)} className="text-xs tabular-nums">
                    {t('keys.rotate')}
                  </Button>
                  <Button variant="destructive-outline" size="sm" onClick={() => { setRevokeId(k.id); setRevokeErr(null); setConfirmRevoke(k) }} className="text-xs tabular-nums">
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
      {showDebugRaw && keys.length > 0 ? (
        <div className="border-t border-enterprise-border bg-enterprise-surface p-4">
          <JsonViewer data={list.data} title={t('keys.rawResponse')} variant="reference" />
        </div>
      ) : null}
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
      description={t('keys.revokeDesc', { name: confirmRevoke?.name ?? '', prefix: confirmRevoke?.keyPrefix ?? 'sk_…' })}
      confirmText={t('keys.revokeKey', { name: confirmRevoke?.name ?? '' })}
      cancelText={t('common.cancel')}
      variant="destructive"
      requirePhrase={CONFIRM_TOKEN.revoke}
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

  const rotateDialog = (
    <ConfirmDialog
      open={!!confirmRotate}
      onOpenChange={(open) => {
        if (!open) setConfirmRotate(null)
      }}
      title={t('keys.rotateTitle')}
      description={t('keys.rotateDesc', { name: confirmRotate?.name ?? '', prefix: confirmRotate?.keyPrefix ?? 'sk_…' })}
      confirmText={t('keys.rotateKey', { name: confirmRotate?.name ?? '' })}
      cancelText={t('common.cancel')}
      variant="destructive"
      requirePhrase={CONFIRM_TOKEN.rotate}
      loading={rotate.isPending}
      onConfirm={() => {
        if (confirmRotate) rotate.mutate(confirmRotate.id)
      }}
      onCancel={() => setConfirmRotate(null)}
    />
  )

  return (
    <>
      {listSection}
      {revokeDialog}
      {rotateDialog}
    </>
  )
}
