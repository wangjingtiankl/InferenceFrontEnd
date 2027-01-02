import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { ListEmpty, ListError, ListSkeleton } from '@/components/ui/list-row'
import { useToast } from '@/components/ui/toast'
import { DedicatedBadgePill } from '@/components/DedicatedBadgeCard'
import { ApiError } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'
import { formatCount } from '@/lib/format'
import {
  createDedicatedProfile,
  dedicatedProfilesKeys,
  deleteDedicatedProfile,
  fetchDedicatedProfiles,
  patchDedicatedProfile,
  replaceDedicatedProfile,
} from '@/lib/resources/dedicatedProfiles'
import { useLocale } from '@/stores/locale'
import type { DedicatedProfile, DedicatedProfileInput } from '@/types/api'
import { EMPTY_PROFILE_FORM, ProfileForm, isLlmDedicatedEngine, profileFormFromRow } from './admin-dedicated/ProfileForm'

export function AdminDedicatedProfiles() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const qc = useQueryClient()
  const { toast } = useToast()
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<DedicatedProfile | null>(null)
  const [search, setSearch] = useState('')

  const listQ = useQuery({
    queryKey: dedicatedProfilesKeys.all,
    queryFn: fetchDedicatedProfiles,
    retry: (count, err) => !(err instanceof ApiError && err.status === 403) && count < 1,
    refetchOnWindowFocus: false,
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: dedicatedProfilesKeys.all })
  }

  const createM = useMutation({
    mutationFn: (input: DedicatedProfileInput) => createDedicatedProfile(input),
    onSuccess: () => {
      setCreating(false)
      invalidate()
      toast({ variant: 'success', title: t('adminDedicatedProfiles.toast.saved') })
    },
    onError: (e) => {
      const msg = explainError(e, { scope: 'dedicatedProfiles', fallback: t('adminDedicatedProfiles.toast.actionFailed'), t }).message
      toast({ variant: 'error', title: msg })
    },
  })

  const patchM = useMutation({
    mutationFn: ({ id, input, replace }: { id: string; input: DedicatedProfileInput; replace: boolean }) =>
      replace ? replaceDedicatedProfile(id, input) : patchDedicatedProfile(id, input),
    onSuccess: () => {
      setEditingId(null)
      invalidate()
      toast({ variant: 'success', title: t('adminDedicatedProfiles.toast.saved') })
    },
    onError: (e) => {
      const msg = explainError(e, { scope: 'dedicatedProfiles', fallback: t('adminDedicatedProfiles.toast.actionFailed'), t }).message
      toast({ variant: 'error', title: msg })
    },
  })

  const deleteM = useMutation({
    mutationFn: (id: string) => deleteDedicatedProfile(id),
    onSuccess: () => {
      setDeleting(null)
      invalidate()
      toast({ variant: 'success', title: t('adminDedicatedProfiles.toast.deleted') })
    },
    onError: (e) => {
      const msg = explainError(e, { scope: 'dedicatedProfiles', fallback: t('adminDedicatedProfiles.toast.actionFailed'), t }).message
      toast({ variant: 'error', title: msg })
    },
  })

  const profiles = useMemo(() => listQ.data ?? [], [listQ.data])
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return profiles
    return profiles.filter((p) =>
      [p.id, p.modelKey, p.revision ?? '', p.gpuType ?? '', p.engine, p.dedicatedTier ?? '', p.notes ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }, [profiles, search])

  const notOperator = listQ.error instanceof ApiError && listQ.error.status === 403

  const body = () => {
    if (listQ.isLoading) return <ListSkeleton count={3} />
    if (listQ.isError) {
      return (
        <div className="px-4 py-6">
          <ListError
            message={
              notOperator
                ? t('adminDedicatedProfiles.errors.notOperator')
                : explainError(listQ.error, { scope: 'dedicatedProfiles', fallback: t('adminDedicatedProfiles.loadFailed'), t }).message
            }
            onRetry={notOperator ? undefined : () => void listQ.refetch()}
          />
        </div>
      )
    }
    return (
      <>
        {(creating || profiles.length === 0) && editingId === null ? (
          <ProfileForm
            initial={EMPTY_PROFILE_FORM}
            submitLabel={t('adminDedicatedProfiles.actions.create')}
            submitting={createM.isPending}
            error={createM.error}
            onSubmit={(input) => createM.mutate(input)}
            onCancel={profiles.length === 0 ? undefined : () => setCreating(false)}
          />
        ) : null}

        {profiles.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-bg px-4 py-2.5">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('adminDedicatedProfiles.searchPlaceholder')}
              aria-label={t('adminDedicatedProfiles.searchPlaceholder')}
              className="max-w-sm font-mono text-xs"
            />
            <span className="font-mono text-xs tabular-nums text-enterprise-muted">
              {formatCount(filtered.length, locale)} / {formatCount(profiles.length, locale)}
            </span>
          </div>
        ) : null}

        {profiles.length === 0 ? null : filtered.length === 0 ? (
          <div className="p-4">
            <ListEmpty
              variant="filtered"
              title={t('consoleUx.common.noMatchesTitle')}
              onClearFilters={() => setSearch('')}
            />
          </div>
        ) : (
          <ul className="divide-y divide-enterprise-border" aria-label={t('adminDedicatedProfiles.listLabel')}>
            {filtered.map((row) => {
              const editing = editingId === row.id
              return (
                <li key={row.id} className="px-4 py-3">
                  {editing ? (
                    <ProfileForm
                      initial={profileFormFromRow(row)}
                      submitLabel={t('adminDedicatedProfiles.actions.save')}
                      submitting={patchM.isPending}
                      error={patchM.error}
                      onSubmit={(input) =>
                        patchM.mutate({
                          id: row.id,
                          input,
                          replace:
                            (isLlmDedicatedEngine(row.engine) && !isLlmDedicatedEngine(input.engine)) ||
                            ((row.cpuOffloadGb != null || (row.cpuOffloadParams?.length ?? 0) > 0) && input.engine !== 'vllm'),
                        })
                      }
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <DedicatedBadgePill
                          dedicated={{
                            badge: 'dedicated',
                            ...(row.dedicatedTier ? { dedicatedTier: row.dedicatedTier } : {}),
                          }}
                        />
                        <Badge variant="secondary" className="font-mono text-xs">
                          {row.engine}
                        </Badge>
                        <Badge variant={row.requireShelf ? 'warning' : 'outline'} className="font-mono text-xs">
                          {row.requireShelf
                            ? t('adminDedicatedProfiles.badges.shelfRequired')
                            : t('adminDedicatedProfiles.badges.shelfOptional')}
                        </Badge>
                        <span className="min-w-0 flex-1 truncate font-mono text-sm font-medium text-enterprise-text">
                          {row.modelKey}
                        </span>
                        <span className="font-mono text-xs text-enterprise-subtle">
                          rev:{row.revision ?? '*'} · gpu:{row.gpuType ?? '*'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-enterprise-muted">
                        {row.quantization ? <span>quant:{row.quantization}</span> : null}
                        {row.kvDtype ? <span>kv:{row.kvDtype}</span> : null}
                        {row.maxModelLen ? <span>maxLen:{row.maxModelLen}</span> : null}
                        {row.maxNumSeqs ? <span>maxSeqs:{row.maxNumSeqs}</span> : null}
                        {row.verifiedSingleStreamTps != null ? <span>{row.verifiedSingleStreamTps} tok/s</span> : null}
                        {row.verifiedTtftMs != null ? <span>TTFT {row.verifiedTtftMs} ms</span> : null}
                        {row.verifiedContextTokens != null ? <span>ctx {formatCount(row.verifiedContextTokens, locale)}</span> : null}
                        {row.verifiedConcurrency != null ? <span>{row.verifiedConcurrency}×</span> : null}
                        {row.compileCacheDir ? <span>cache:{row.compileCacheDir}</span> : null}
                        {row.cpuOffloadGb != null ? <span>cpuOffload:{row.cpuOffloadGb} GiB</span> : null}
                        {row.cpuOffloadParams?.length ? <span>cpuOffloadParams:{row.cpuOffloadParams.join(', ')}</span> : null}
                      </div>

                      {row.notes ? <p className="text-xs leading-5 text-enterprise-muted">{row.notes}</p> : null}

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-enterprise-subtle">{row.id}</span>
                        <span className="flex-1" aria-hidden="true" />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setCreating(false)
                            setEditingId(row.id)
                          }}
                        >
                          {t('adminDedicatedProfiles.actions.edit')}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-enterprise-danger hover:text-enterprise-danger"
                          onClick={() => setDeleting(row)}
                        >
                          {t('adminDedicatedProfiles.actions.delete')}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </>
    )
  }

  return (
    <BlueprintShell>
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        {listQ.isSuccess && <nav className="mb-4 flex items-center gap-5 border-b border-enterprise-border pb-3 text-sm">
          <Badge variant="warning">{t('adminMetered.operatorBadge')}</Badge>
          <Link className="text-enterprise-indigo" to="/admin/announcements">{t('announcements.admin.title')}</Link>
          <strong aria-current="page">{t('adminDedicatedProfiles.title')}</strong>
        </nav>}
        <PageHeader
          titleKey="adminDedicatedProfiles.title"
          descriptionKey="adminDedicatedProfiles.description"
          actions={
            <>
              <Link
                to="/deployments"
                className="inline-flex h-8 items-center rounded-full border border-enterprise-border bg-enterprise-bg px-3 text-xs font-medium text-enterprise-muted hover:text-enterprise-text"
              >
                {t('adminDedicatedProfiles.backToDeployments')}
              </Link>
              <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                {t('adminDedicatedProfiles.count', { count: profiles.length })}
              </Badge>
              {!creating && profiles.length > 0 ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingId(null)
                    setCreating(true)
                  }}
                >
                  {t('adminDedicatedProfiles.actions.new')}
                </Button>
              ) : undefined}
            </>
          }
        />
      </div>
      {body()}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title={t('adminDedicatedProfiles.deleteTitle')}
        description={t('adminDedicatedProfiles.deleteDesc', { modelKey: deleting?.modelKey ?? '' })}
        confirmText={t('adminDedicatedProfiles.actions.delete')}
        cancelText={t('common.cancel')}
        variant="destructive"
        loading={deleteM.isPending}
        onConfirm={() => deleting && deleteM.mutate(deleting.id)}
      />
    </BlueprintShell>
  )
}
