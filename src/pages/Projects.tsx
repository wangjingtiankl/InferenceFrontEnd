import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { formatApiError, type TranslateFn } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { projectsKeys, fetchProjects, createProject, updateProject } from '@/lib/resources/projects'
import type { Project } from '@/lib/resources/projects'
import { formatDateLocale } from '@/lib/unwrap'
import { formatCount } from '@/lib/format'
import { useOpenOn } from '@/lib/use-open-on'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import type { BadgeVariant } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { Input, Label } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CopyableId } from '@/components/CopyableId'
import { DataToolbar } from '@/components/ui/data-toolbar'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ListError, ListSkeleton, ListEmpty } from '@/components/ui/list-row'
import { ChevronDown } from 'lucide-react'

const NO_PROJECTS: Project[] = []

const STATE_PILL_TEXT: Record<BadgeVariant, string> = {
  default: 'text-enterprise-indigo',
  secondary: '',
  success: 'text-enterprise-success',
  warning: 'text-enterprise-warning',
  danger: 'text-enterprise-danger',
  info: 'text-enterprise-indigo',
  outline: '',
}

function statePillTextClass(state: string, domain?: Parameters<typeof stateBadge>[1]): string {
  return STATE_PILL_TEXT[stateBadge(state, domain)]
}

export function Projects() {
  const { t } = useTranslation()
  const tr: TranslateFn = t
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'projects.selectOrg', descKey: 'projects.selectOrgHint' })
  const qc = useQueryClient()
  const { toast } = useToast()

  const [formOpen, setFormOpen] = useState(false)
  const [name, setName] = useState('')
  const [clientLabel, setClientLabel] = useState('')
  const [confirmArchive, setConfirmArchive] = useState<Project | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'archived'>('all')

  const list = useOrgQuery(projectsKeys.list, (orgId) => fetchProjects(orgId))

  const rows = list.data ?? NO_PROJECTS
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        (p.clientLabel ?? '').toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      )
    })
  }, [rows, search, statusFilter])

  const listEmpty = list.isSuccess && rows.length === 0
  useOpenOn(listEmpty, () => setFormOpen(true))

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: projectsKeys.all(activeOrgId) })
  }

  const create = useOrgMutation(
    (orgId) =>
      createProject(orgId, {
        name: name.trim(),
        ...(clientLabel.trim() ? { clientLabel: clientLabel.trim() } : {}),
      }),
    {
      onSuccess: () => {
        setName('')
        setClientLabel('')
        setFormOpen(false)
        invalidateAll()
        toast({ variant: 'success', title: t('projects.toasts.createdTitle'), description: t('projects.toasts.createdDesc') })
      },
      onError: (e) => {
        toast({ variant: 'error', title: t('projects.errors.failedToCreate'), description: formatApiError(e, t('projects.errors.failedToCreate')) })
      },
    },
  )

  const archive = useOrgMutation((orgId, projectId: string) => updateProject(orgId, projectId, { status: 'archived' }), {
    onSuccess: () => {
      setConfirmArchive(null)
      invalidateAll()
      toast({ variant: 'success', title: t('projects.toasts.archivedTitle'), description: t('projects.toasts.archivedDesc') })
    },
    onError: (e) => {
      setConfirmArchive(null)
      toast({ variant: 'error', title: t('projects.errors.failedToArchive'), description: formatApiError(e, t('projects.errors.failedToArchive')) })
    },
  })

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!name.trim()) return
    create.mutate()
  }

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader titleKey="projects.title" descriptionKey="projects.description" />
          </div>
          {orgGuard.node}
        </div>
      </BlueprintShell>
    )
  }

  const columns: Column<Project>[] = [
    {
      id: 'name',
      header: t('projects.table.name'),
      cell: (p) => (
        <Link to={`/projects/${p.id}`} className="font-medium text-enterprise-indigo hover:underline">
          {p.name}
        </Link>
      ),
    },
    {
      id: 'clientLabel',
      header: t('projects.table.clientLabel'),
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell',
      cell: (p) => <span className="text-enterprise-muted">{p.clientLabel ?? '—'}</span>,
    },
    {
      id: 'status',
      header: t('projects.table.status'),
      cellClassName: 'whitespace-nowrap',
      cell: (p) => (
        <Badge variant="outline" className="px-1.5 py-0">
          <span className={statePillTextClass(p.status, 'project')}>
            {humanStateLabel(p.status, { t: tr, domain: 'project' }).label}
          </span>
        </Badge>
      ),
    },
    {
      id: 'created',
      header: t('projects.table.created'),
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden whitespace-nowrap sm:table-cell',
      cell: (p) => <span className="font-mono text-enterprise-muted">{formatDateLocale(p.createdAt, locale)}</span>,
    },
    {
      id: 'actions',
      header: t('projects.table.actions'),
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      cell: (p) => (
        <div className="flex items-center justify-end gap-2">
          <CopyableId id={p.id} />
          {p.status === 'active' ? (
            <Button variant="outline" size="sm" onClick={() => setConfirmArchive(p)} className="text-xs">
              {t('projects.archive')}
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  const activeCount = rows.filter((r) => r.status === 'active').length
  const archivedCount = rows.length - activeCount

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="projects.title"
            descriptionKey="projects.description"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {t('projects.count', { count: rows.length })}
                </Badge>
                <Button
                  type="button"
                  variant={formOpen ? 'secondary' : 'default'}
                  size="sm"
                  onClick={() => setFormOpen((v) => !v)}
                  aria-expanded={formOpen}
                  aria-controls="projects-create-panel"
                  className="shrink-0 gap-1.5"
                >
                  {formOpen ? t('projects.createCollapse') : t('projects.createTitle')}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
              </>
            }
          />
        </div>

        {formOpen ? (
          <div id="projects-create-panel" className="border-b border-enterprise-border bg-enterprise-surface p-4">
            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-semibold leading-none tracking-tight text-enterprise-text">{t('projects.createTitle')}</h2>
                <p className="mt-1 text-xs leading-4 text-enterprise-muted">{t('projects.createDesc')}</p>
              </div>
              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pj-name">{t('projects.form.nameLabel')}</Label>
                    <Input
                      id="pj-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('projects.form.namePlaceholder')}
                      className="focus-visible:ring-enterprise-indigo"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pj-client">{t('projects.form.clientLabel')}</Label>
                    <Input
                      id="pj-client"
                      value={clientLabel}
                      onChange={(e) => setClientLabel(e.target.value)}
                      placeholder={t('projects.form.clientLabelPlaceholder')}
                      className="focus-visible:ring-enterprise-indigo"
                    />
                    <p className="text-[12px] leading-4 text-enterprise-muted">{t('projects.form.clientLabelHint')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button type="submit" loading={create.isPending} disabled={!name.trim()} className="rounded-full focus-visible:ring-enterprise-indigo">
                    {t('projects.form.createButton')}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        ) : null}

        {rows.length > 0 ? (
          <DataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={t('consoleUx.projects.searchPlaceholder')}
            activeFilter={statusFilter}
            onFilterChange={setStatusFilter}
            filters={[
              { value: 'all', label: t('datasets.filter.all'), count: rows.length },
              { value: 'active', label: humanStateLabel('active', { t: tr, domain: 'project' }).label, count: activeCount },
              { value: 'archived', label: humanStateLabel('archived', { t: tr, domain: 'project' }).label, count: archivedCount },
            ]}
            countLabel={`${formatCount(filteredRows.length, locale)} / ${formatCount(rows.length, locale)}`}
          />
        ) : null}

        {list.isLoading ? (
          <div className="p-4"><ListSkeleton count={3} /></div>
        ) : list.isError ? (
          <div className="p-4">
            <ListError message={formatApiError(list.error, t('projects.errors.failedToLoad'))} onRetry={() => void list.refetch()} />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-4">
            <ListEmpty
              illustration="generic"
              title={t('projects.empty')}
              action={
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => setFormOpen(true)}>
                  {t('projects.form.createButton')}
                </Button>
              }
            />
          </div>
        ) : filteredRows.length === 0 ? (
          <EmptyState
            variant="filtered"
            illustration="search"
            title={t('consoleUx.common.noMatchesTitle')}
            description={t('consoleUx.common.noMatchesDesc')}
            className="m-4"
            onClearFilters={() => {
              setSearch('')
              setStatusFilter('all')
            }}
          />
        ) : (
          <div className="p-4">
            <Table<Project>
              caption={t('projects.listTitle')}
              ariaLabel={t('projects.listTitle')}
              columns={columns}
              data={filteredRows}
              density="compact"
              getRowId={(row) => row.id}
              emptyText={t('projects.empty')}
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmArchive}
        onOpenChange={(open) => {
          if (!open) setConfirmArchive(null)
        }}
        title={t('projects.archiveTitle')}
        description={t('projects.archiveDesc', { name: confirmArchive?.name ?? '' })}
        confirmText={t('projects.archive')}
        cancelText={t('common.cancel')}
        variant="destructive"
        loading={archive.isPending}
        onConfirm={() => {
          if (confirmArchive) archive.mutate(confirmArchive.id)
        }}
        onCancel={() => setConfirmArchive(null)}
      />
    </BlueprintShell>
  )
}
