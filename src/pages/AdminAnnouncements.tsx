import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/components/ui/toast'
import { ListEmpty, ListError, ListSkeleton } from '@/components/ui/list-row'
import { ApiError, formatApiError } from '@/lib/api'
import {
  announcementsKeys,
  announcementActionPath,
  createAnnouncement,
  deleteAnnouncement,
  fetchAdminAnnouncements,
  updateAnnouncement,
  type AdminAnnouncement,
  type AnnouncementKind,
  type CreateAnnouncementInput,
} from '@/lib/resources/announcements'
import { formatRelativeTimeLocale } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { Link } from 'react-router-dom'


const toLocalInput = (iso: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
const fromLocalInput = (v: string): string | null => (v ? new Date(v).toISOString() : null)

type FormState = {
  kind: AnnouncementKind
  pinned: boolean
  titleZh: string
  bodyZh: string
  titleEn: string
  bodyEn: string
  actionUrl: string
  startsAt: string
  endsAt: string
}

const EMPTY_FORM: FormState = {
  kind: 'announcement',
  pinned: false,
  titleZh: '',
  bodyZh: '',
  titleEn: '',
  bodyEn: '',
  actionUrl: '',
  startsAt: '',
  endsAt: '',
}

function formFromRow(row: AdminAnnouncement): FormState {
  return {
    kind: row.kind,
    pinned: row.pinned,
    titleZh: row.titleZh,
    bodyZh: row.bodyZh,
    titleEn: row.titleEn ?? '',
    bodyEn: row.bodyEn ?? '',
    actionUrl: row.actionUrl ?? '',
    startsAt: toLocalInput(row.startsAt),
    endsAt: toLocalInput(row.endsAt),
  }
}

function formToInput(f: FormState): CreateAnnouncementInput {
  return {
    kind: f.kind,
    pinned: f.pinned,
    titleZh: f.titleZh.trim(),
    bodyZh: f.bodyZh,
    titleEn: f.titleEn.trim() || null,
    bodyEn: f.bodyEn || null,
    actionUrl: f.actionUrl.trim() || null,
    startsAt: fromLocalInput(f.startsAt),
    endsAt: fromLocalInput(f.endsAt),
  }
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required ? (
          <>
            {' '}
            <span aria-hidden="true" className="text-enterprise-danger">
              *
            </span>
            <span className="sr-only">{t('common.required')}</span>
          </>
        ) : null}
      </Label>
      {children}
      {hint ? <p className="text-sm text-enterprise-muted">{hint}</p> : null}
    </div>
  )
}

function AnnouncementForm({
  initial,
  submitLabel,
  submitting,
  error,
  onSubmit,
  onCancel,
}: {
  initial: FormState
  submitLabel: string
  submitting: boolean
  error: unknown
  onSubmit: (input: CreateAnnouncementInput) => void
  onCancel?: () => void
}) {
  const { t } = useTranslation()
  const [f, setF] = useState<FormState>(initial)
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }))
  const reversed = !!f.endsAt && !!f.startsAt && Date.parse(f.endsAt) <= Date.parse(f.startsAt)
  const canSubmit = f.titleZh.trim().length > 0 && !submitting && !reversed

  return (
    <form
      className="space-y-3 border-b border-enterprise-border bg-enterprise-surface px-4 py-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSubmit) onSubmit(formToInput(f))
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('announcements.form.kind')}>
          <Select value={f.kind} onChange={(e) => set('kind', e.target.value as AnnouncementKind)}>
            <option value="announcement">{t('announcements.kind.announcement')}</option>
            <option value="activity">{t('announcements.kind.activity')}</option>
          </Select>
        </Field>
        <Field label={t('announcements.form.actionUrl')} hint={t('announcements.form.actionUrlHint')}>
          <Input
            value={f.actionUrl}
            onChange={(e) => set('actionUrl', e.target.value)}
            placeholder="/billing?topup=19.00"
            className="font-mono"
          />
        </Field>
      </div>
      <Field label={t('announcements.form.titleZh')} required>
        <Input value={f.titleZh} onChange={(e) => set('titleZh', e.target.value)} />
      </Field>
      <Field label={t('announcements.form.bodyZh')}>
        <Textarea value={f.bodyZh} onChange={(e) => set('bodyZh', e.target.value)} rows={3} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('announcements.form.titleEn')}>
          <Input value={f.titleEn} onChange={(e) => set('titleEn', e.target.value)} />
        </Field>
        <Field label={t('announcements.form.bodyEn')}>
          <Textarea value={f.bodyEn} onChange={(e) => set('bodyEn', e.target.value)} rows={3} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t('announcements.form.startsAt')} hint={t('announcements.form.windowHint')}>
          <Input type="datetime-local" value={f.startsAt} onChange={(e) => set('startsAt', e.target.value)} className="font-mono" />
        </Field>
        <Field label={t('announcements.form.endsAt')}>
          <Input type="datetime-local" value={f.endsAt} onChange={(e) => set('endsAt', e.target.value)} className="font-mono" />
        </Field>
        <Field label={t('announcements.form.pinned')} hint={t('announcements.form.pinnedHint')}>
          <label className="flex h-[var(--control-h)] items-center gap-2">
            <input
              type="checkbox"
              checked={f.pinned}
              onChange={(e) => set('pinned', e.target.checked)}
              className="h-4 w-4 accent-[var(--enterprise-indigo-solid)]"
            />
            <span className="text-sm text-enterprise-muted">{t('announcements.form.pinnedLabel')}</span>
          </label>
        </Field>
      </div>
      {reversed && <p role="alert" className="text-sm text-enterprise-danger">{t('studio.window')}</p>}
      {f.titleZh.trim() && <section className="space-y-2 rounded-control border border-enterprise-border bg-enterprise-bg p-4 text-sm">
        <h3 className="font-medium">{t(`announcements.kind.${f.kind}`)} · {t('studio.preview')} · {f.startsAt || '—'} → {f.endsAt || '—'}</h3>
        <strong className="block break-words">{f.titleZh}</strong><p className="whitespace-pre-wrap break-words">{f.bodyZh}</p>
        {f.titleEn && <><strong className="block break-words">{f.titleEn}</strong><p className="whitespace-pre-wrap break-words">{f.bodyEn}</p></>}
      </section>}
      {error ? (
        <p role="alert" className="text-xs text-enterprise-danger">
          {formatApiError(error, t('announcements.form.saveFailed'))}
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={!canSubmit} loading={submitting}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        ) : null}
      </div>
    </form>
  )
}

function windowBadge(row: AdminAnnouncement, t: (k: string) => string) {
  const now = Date.now()
  if (row.startsAt && Date.parse(row.startsAt) > now) {
    return <Badge variant="info" className="font-mono text-xs">{t('announcements.window.scheduled')}</Badge>
  }
  if (row.endsAt && Date.parse(row.endsAt) <= now) {
    return <Badge variant="secondary" className="font-mono text-xs">{t('announcements.window.expired')}</Badge>
  }
  return <Badge variant="success" className="font-mono text-xs">{t('announcements.window.live')}</Badge>
}

export function AdminAnnouncements() {
  const { t } = useTranslation()
  const locale = useLocale((s) => s.locale)
  const qc = useQueryClient()
  const { toast } = useToast()
  const [creating, setCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<AdminAnnouncement | null>(null)

  const listQ = useQuery({
    queryKey: announcementsKeys.admin,
    queryFn: fetchAdminAnnouncements,
    retry: 1,
    refetchOnWindowFocus: false,
  })

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: announcementsKeys.admin })
    void qc.invalidateQueries({ queryKey: announcementsKeys.public })
  }

  const createM = useMutation({
    mutationFn: (input: CreateAnnouncementInput) => createAnnouncement(input),
    onSuccess: () => {
      setCreating(false)
      invalidate()
      toast({ variant: 'success', title: t('adminAnnouncements.toast.saved') })
    },
    onError: (e) => {
      toast({ variant: 'error', title: formatApiError(e, t('adminAnnouncements.toast.actionFailed')) })
    },
  })
  const updateM = useMutation({
    mutationFn: ({ id, input }: { id: string; input: CreateAnnouncementInput }) => updateAnnouncement(id, input),
    onSuccess: () => {
      setEditingId(null)
      invalidate()
      toast({ variant: 'success', title: t('adminAnnouncements.toast.saved') })
    },
    onError: (e) => {
      toast({ variant: 'error', title: formatApiError(e, t('adminAnnouncements.toast.actionFailed')) })
    },
  })
  const pinM = useMutation({
    mutationFn: (row: AdminAnnouncement) => updateAnnouncement(row.id, { pinned: !row.pinned }),
    onSuccess: () => {
      invalidate()
      toast({ variant: 'success', title: t('adminAnnouncements.toast.saved') })
    },
    onError: (e) => {
      toast({ variant: 'error', title: formatApiError(e, t('adminAnnouncements.toast.actionFailed')) })
    },
  })
  const deleteM = useMutation({
    mutationFn: (id: string) => deleteAnnouncement(id),
    onSuccess: () => {
      setDeleting(null)
      invalidate()
      toast({ variant: 'success', title: t('adminAnnouncements.toast.deleted') })
    },
    onError: (e) => {
      toast({ variant: 'error', title: formatApiError(e, t('adminAnnouncements.toast.actionFailed')) })
    },
  })

  const items = useMemo(() => listQ.data ?? [], [listQ.data])
  const notOperator = listQ.error instanceof ApiError && listQ.error.status === 403

  const body = () => {
    if (listQ.isLoading) return <ListSkeleton count={3} />
    if (listQ.isError) {
      return (
        <div className="px-4 py-6">
          <ListError
            message={
              notOperator
                ? t('announcements.admin.notOperator')
                : formatApiError(listQ.error, t('announcements.admin.loadFailed'))
            }
            onRetry={notOperator ? undefined : () => void listQ.refetch()}
          />
        </div>
      )
    }
    return (
      <>
        {(creating || items.length === 0) && editingId === null ? (
          <AnnouncementForm
            initial={EMPTY_FORM}
            submitLabel={t('announcements.admin.publish')}
            submitting={createM.isPending}
            error={createM.error}
            onSubmit={(input) => createM.mutate(input)}
            onCancel={items.length === 0 ? undefined : () => setCreating(false)}
          />
        ) : null}
        {items.length === 0 && !listQ.isLoading ? null : (
          <ul className="divide-y divide-enterprise-border" aria-label={t('announcements.admin.listLabel')}>
            {items.map((row) => {
              const rel = formatRelativeTimeLocale(row.createdAt, locale)
              const actionPath = announcementActionPath(row)
              const editing = editingId === row.id
              return (
                <li key={row.id} className="px-4 py-3">
                  {editing ? (
                    <AnnouncementForm
                      initial={formFromRow(row)}
                      submitLabel={t('announcements.admin.save')}
                      submitting={updateM.isPending}
                      error={updateM.error}
                      onSubmit={(input) => updateM.mutate({ id: row.id, input })}
                      onCancel={() => setEditingId(null)}
                    />
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={row.kind === 'activity' ? 'info' : 'secondary'} className="font-mono text-xs">
                          {t(`announcements.kind.${row.kind}`)}
                        </Badge>
                        {row.pinned ? (
                          <Badge variant="warning" className="font-mono text-xs">{t('announcements.pinned')}</Badge>
                        ) : null}
                        {windowBadge(row, t)}
                        <span className="min-w-0 flex-1 truncate text-sm font-medium tracking-tight text-enterprise-text">
                          {row.titleZh}
                        </span>
                        <span className="shrink-0 font-mono text-xs text-enterprise-subtle" title={rel.title}>
                          {rel.label}
                        </span>
                      </div>
                      {row.bodyZh ? (
                        <p className="mt-1 truncate text-xs leading-5 text-enterprise-muted">{row.bodyZh}</p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-enterprise-subtle" title={row.id}>
                          {row.id}
                        </span>
                        {actionPath ? (
                          <Link to={actionPath} className="font-mono text-xs text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text">
                            {actionPath}
                          </Link>
                        ) : null}
                        <span className="flex-1" aria-hidden="true" />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={pinM.isPending}
                          onClick={() => pinM.mutate(row)}
                        >
                          {row.pinned ? t('announcements.admin.unpin') : t('announcements.admin.pin')}
                        </Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setEditingId(row.id)}>
                          {t('announcements.admin.edit')}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-enterprise-danger hover:text-enterprise-danger"
                          onClick={() => setDeleting(row)}
                        >
                          {t('announcements.admin.delete')}
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {items.length === 0 ? (
          <div className="p-4">
            <ListEmpty title={t('announcements.admin.empty')} />
          </div>
        ) : null}
      </>
    )
  }

  return (
    <BlueprintShell>
      <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
        {listQ.isSuccess && <nav className="mb-4 flex items-center gap-5 border-b border-enterprise-border pb-3 text-sm">
          <Badge variant="warning">{t('adminMetered.operatorBadge')}</Badge>
          <strong aria-current="page">{t('announcements.admin.title')}</strong>
          <Link className="text-enterprise-indigo" to="/admin/dedicated-profiles">{t('adminDedicatedProfiles.title')}</Link>
        </nav>}
        <PageHeader
          titleKey="announcements.admin.title"
          descriptionKey="announcements.admin.description"
          actions={
            <>
              <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                {t('announcements.admin.count', { count: items.length })}
              </Badge>
              {!creating && items.length > 0 ? (
                <Button size="sm" onClick={() => setCreating(true)}>
                  {t('announcements.admin.new')}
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
        title={t('announcements.admin.deleteTitle')}
        description={t('announcements.admin.deleteDesc', { title: deleting?.titleZh ?? '' })}
        confirmText={t('announcements.admin.delete')}
        cancelText={t('common.cancel')}
        variant="destructive"
        loading={deleteM.isPending}
        onConfirm={() => deleting && deleteM.mutate(deleting.id)}
      />
    </BlueprintShell>
  )
}
