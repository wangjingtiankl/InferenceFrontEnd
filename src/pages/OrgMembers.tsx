import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgGuard } from '@/components/OrgGuard'
import { useAuth } from '@/stores/auth'
import { formatApiError } from '@/lib/api'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { membersKeys, fetchOrgSummary, fetchOrgMembers, addMember, updateMemberRole, removeMember } from '@/lib/resources/members'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { formatCount } from '@/lib/format'
import { useOpenOn } from '@/lib/use-open-on'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { DataToolbar } from '@/components/ui/data-toolbar'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell } from '@/components/blueprint/BlueprintShell'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ListError, ListSkeleton, ListEmpty } from '@/components/ui/list-row'
import { ChevronDown } from 'lucide-react'
import type { OrgMember, OrgMemberRole } from '@/types/api'

const NO_MEMBERS: OrgMember[] = []
const USER_ID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ROLE_VARIANT: Record<OrgMemberRole, 'default' | 'info' | 'secondary'> = {
  owner: 'default',
  admin: 'info',
  member: 'secondary',
}

export function OrgMembers() {
  const { t } = useTranslation()
  const { locale } = useLocale()
  const { activeOrgId } = useOrg()
  const orgGuard = useOrgGuard({ titleKey: 'members.selectOrg', descKey: 'members.selectOrgHint' })
  const { user } = useAuth()
  const qc = useQueryClient()
  const { toast } = useToast()

  const [inviteUserId, setInviteUserId] = useState('')
  const [inviteRole, setInviteRole] = useState<OrgMemberRole>('member')
  const [inviteOrg, setInviteOrg] = useState<string | null>(null)
  const permission = inviteRole === 'member' ? t('studio.member') : inviteRole === 'admin' ? t('studio.admin') : t('members.ownerLocked')
  const [inviteErr, setInviteErr] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<OrgMember | null>(null)
  const [confirmRole, setConfirmRole] = useState<{ member: OrgMember; role: OrgMemberRole } | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | OrgMemberRole>('all')

  const summary = useOrgQuery(membersKeys.summary, (orgId) => fetchOrgSummary(orgId))
  const list = useOrgQuery(membersKeys.list, (orgId) => fetchOrgMembers(orgId))

  const myRole = summary.data?.myRole ?? null
  const canManage = myRole === 'owner' || myRole === 'admin'

  const members = (list.data ?? NO_MEMBERS) as OrgMember[]
  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return members.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false
      if (!q) return true
      return (
        (m.user?.name ?? '').toLowerCase().includes(q) ||
        (m.user?.email ?? '').toLowerCase().includes(q) ||
        m.userId.toLowerCase().includes(q)
      )
    })
  }, [members, search, roleFilter])

  const listEmpty = canManage && list.isSuccess && members.length === 0
  useOpenOn(listEmpty, () => setFormOpen(true))

  const invalidateMembers = () => {
    void qc.invalidateQueries({ queryKey: membersKeys.all(activeOrgId) })
  }

  const memberName = (m: OrgMember): string =>
    m.user?.name?.trim() || m.user?.email?.split('@')[0]?.trim() || shortId(m.userId, 8)

  const invite = useOrgMutation(
    (orgId, vars: { userId: string; role: OrgMemberRole }) => addMember(orgId, vars.userId, vars.role),
    {
      onSuccess: (member) => {
        setInviteUserId('')
        setInviteRole('member')
        setInviteErr(null)
        setFormOpen(false)
        invalidateMembers()
        toast({
          variant: 'success',
          title: t('members.toasts.invitedTitle'),
          description: t('members.toasts.invitedDesc', { name: memberName(member), role: t(`members.role.${member.role}`) }),
        })
      },
      onError: (e) => {
        const msg = explainError(e, { t, scope: 'members', fallback: t('members.errors.failedToInvite') }).message
        setInviteErr(msg)
        toast({ variant: 'error', title: t('members.errors.failedToInvite'), description: msg })
      },
    },
  )

  const changeRole = useOrgMutation(
    (orgId, vars: { userId: string; role: OrgMemberRole }) => updateMemberRole(orgId, vars.userId, vars.role),
    {
      onSuccess: (member) => {
        setConfirmRole(null)
        invalidateMembers()
        toast({
          variant: 'success',
          title: t('members.toasts.roleUpdatedTitle'),
          description: t('members.toasts.roleUpdatedDesc', { name: memberName(member), role: t(`members.role.${member.role}`) }),
        })
      },
      onError: (e) => {
        setConfirmRole(null)
        const msg = explainError(e, { t, scope: 'members', fallback: t('members.errors.failedToUpdateRole') }).message
        toast({ variant: 'error', title: t('members.errors.failedToUpdateRole'), description: msg })
        invalidateMembers()
      },
    },
  )

  const remove = useOrgMutation((orgId, userId: string) => removeMember(orgId, userId), {
    onSuccess: (_data, userId) => {
      setConfirmRemove(null)
      invalidateMembers()
      const name = members.find((m) => m.userId === userId)
      toast({
        variant: 'success',
        title: t('members.toasts.removedTitle'),
        description: t('members.toasts.removedDesc', { name: name ? memberName(name) : shortId(userId, 8) }),
      })
    },
    onError: (e) => {
      setConfirmRemove(null)
      const msg = explainError(e, { t, scope: 'members', fallback: t('members.errors.failedToRemove') }).message
      toast({ variant: 'error', title: t('members.errors.failedToRemove'), description: msg })
    },
  })

  if (orgGuard.state !== 'ready') {
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader titleKey="members.title" descriptionKey="members.description" />
          </div>
          {orgGuard.node}
        </div>
      </BlueprintShell>
    )
  }

  const trimmedInvite = inviteUserId.trim()
  const inviteUserIdInvalid = trimmedInvite.length > 0 && !USER_ID_SHAPE.test(trimmedInvite)

  const joinedLabel = (m: OrgMember): string => {
    try { return formatDateLocale(m.joinedAt, locale) } catch { return m.joinedAt }
  }

  const isOwner = myRole === 'owner'
  const roleEditable = (m: OrgMember): boolean => canManage && m.role !== 'owner' && m.userId !== user?.id
  const rolePending = (m: OrgMember): boolean => changeRole.isPending && changeRole.variables?.userId === m.userId
  const removeBlockReason = (m: OrgMember): string | null => {
    if (m.role === 'owner') return t('members.ownerLocked')
    if (m.userId === user?.id) return t('members.cannotRemoveSelf')
    return null
  }

  const roleControl = (m: OrgMember) =>
    roleEditable(m) ? (
      <Select
        value={m.role}
        disabled={rolePending(m)}
        aria-label={t('members.table.role')}
        className="h-8 w-28"
        onChange={(e) => {
          const role = e.target.value as OrgMemberRole
          if (role !== m.role) setConfirmRole({ member: m, role })
        }}
      >
        {isOwner ? <option value="owner">{t('members.role.owner')}</option> : null}
        <option value="admin">{t('members.role.admin')}</option>
        <option value="member">{t('members.role.member')}</option>
      </Select>
    ) : (
      <Badge variant={ROLE_VARIANT[m.role]} className="px-1.5 py-0" title={canManage && m.role === 'owner' ? t('members.ownerLocked') : undefined}>
        {t(`members.role.${m.role}`)}
      </Badge>
    )

  const removeButton = (m: OrgMember, className?: string) => {
    if (removeBlockReason(m)) return null
    return (
      <Button variant="destructive" size="sm" onClick={() => setConfirmRemove(m)} className={className}>
        {t('members.remove')}
      </Button>
    )
  }

  const columns: Column<OrgMember>[] = [
    {
      id: 'member',
      header: t('members.table.member'),
      cell: (m) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-enterprise-text">{memberName(m)}</span>
          {m.userId === user?.id ? <Badge variant="outline" className="px-1.5 py-0">{t('members.you')}</Badge> : null}
          <CopyableId id={m.userId} />
        </div>
      ),
    },
    {
      id: 'email',
      header: t('members.table.email'),
      cell: (m) => {
        const email = m.user?.email || t('members.noEmail')
        return <span className="block max-w-[16rem] truncate font-mono text-enterprise-muted" title={m.user?.email || undefined}>{email}</span>
      },
    },
    { id: 'role', header: t('members.table.role'), cell: (m) => roleControl(m) },
    { id: 'joined', header: t('members.table.joined'), cell: (m) => <span className="font-mono text-enterprise-muted">{joinedLabel(m)}</span> },
  ]
  if (canManage) {
    columns.push({
      id: 'actions',
      header: t('members.table.actions'),
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      cell: (m) => <div className="flex items-center justify-end gap-2">{removeButton(m, 'text-xs tabular-nums')}</div>,
    })
  }

  const handleInviteSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!trimmedInvite || inviteUserIdInvalid || invite.isPending) return
    setInviteOrg(activeOrgId)
  }

  const memberCount = summary.data?.memberCount ?? members.length

  return (
    <BlueprintShell>
      <div className="space-y-0">
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="members.title"
            descriptionKey="members.description"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {t('members.memberCount', { count: memberCount })}
                </Badge>
                {canManage ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setFormOpen((v) => !v)}
                    aria-expanded={formOpen}
                    aria-controls="members-invite-panel"
                    className="shrink-0 gap-1.5"
                  >
                    {formOpen ? t('members.inviteCollapse') : t('members.inviteTitle')}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                  </Button>
                ) : null}
              </>
            }
          />
        </div>

        {!canManage ? (
          <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
            <p className="text-xs tabular-nums text-enterprise-muted">{t('members.readOnlyHint')}</p>
          </div>
        ) : null}

        {canManage && formOpen ? (
          <div id="members-invite-panel" className="border-b border-enterprise-border bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-section text-enterprise-text">{t('members.inviteTitle')}</h2>
              <p className="text-xs tabular-nums text-enterprise-muted">{t('members.inviteSubtitle')}</p>
            </div>
            <form onSubmit={handleInviteSubmit} className="mt-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="member-user-id" className="text-xs tabular-nums tracking-wide">{t('members.userIdLabel')}</Label>
                  <Input
                    id="member-user-id"
                    value={inviteUserId}
                    onChange={(e) => { setInviteUserId(e.target.value); setInviteErr(null) }}
                    placeholder={t('members.userIdPlaceholder')}
                    maxLength={36}
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={inviteUserIdInvalid || undefined}
                    aria-describedby={inviteUserIdInvalid ? 'member-user-id-error' : undefined}
                    className="font-mono text-xs tabular-nums"
                  />
                  {inviteUserIdInvalid ? (
                    <p id="member-user-id-error" role="alert" className="text-xs leading-5 text-enterprise-danger">
                      {t('members.errors.invalidUserId')}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-end gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="member-role" className="text-xs tabular-nums tracking-wide">{t('members.roleLabel')}</Label>
                    <Select id="member-role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as OrgMemberRole)} className="w-32">
                      <option value="member">{t('members.role.member')}</option>
                      <option value="admin">{t('members.role.admin')}</option>
                      {isOwner ? <option value="owner">{t('members.role.owner')}</option> : null}
                    </Select>
                  </div>
                  <Button type="submit" loading={invite.isPending} disabled={!trimmedInvite || inviteUserIdInvalid}>
                    {t('members.invite')}
                  </Button>
                </div>
              </div>
              <p className="text-sm font-medium">{t(`members.role.${inviteRole}`)} · {permission}</p>
              <p className="text-xs tabular-nums text-enterprise-muted">{t('members.myUserIdHint')}</p>
              {user?.id ? (
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-enterprise-muted">
                  <span>{t('members.myUserId')}</span>
                  <CopyableId id={user.id} />
                </div>
              ) : null}
              {inviteErr && <ListError message={inviteErr} className="mt-3" />}
            </form>
          </div>
        ) : null}

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('members.listTitle')}</h2>
              <span className="text-xs tabular-nums text-enterprise-muted">{t('members.memberCount', { count: memberCount })}</span>
            </div>
          </div>

          {members.length > 0 ? (
            <DataToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={t('consoleUx.members.searchPlaceholder')}
              activeFilter={roleFilter}
              onFilterChange={setRoleFilter}
              filters={[
                { value: 'all', label: t('datasets.filter.all'), count: members.length },
                ...(['owner', 'admin', 'member'] as const).map((r) => ({
                  value: r,
                  label: t(`members.role.${r}`),
                  count: members.filter((m) => m.role === r).length,
                })),
              ]}
              countLabel={`${formatCount(filteredMembers.length, locale)} / ${formatCount(members.length, locale)}`}
            />
          ) : null}

          {list.isLoading ? (
            <div className="p-4"><ListSkeleton count={3} /></div>
          ) : list.isError ? (
            <div className="p-4">
              <ListError message={formatApiError(list.error, t('members.errors.failedToLoad'))} onRetry={() => void list.refetch()} />
            </div>
          ) : members.length === 0 ? (
            <div className="p-4">
              <ListEmpty
                illustration="generic"
                title={t('common.noData')}
                action={canManage ? <Button size="sm" variant="outline" className="rounded-full" onClick={() => setFormOpen(true)}>{t('members.inviteTitle')}</Button> : undefined}
              />
            </div>
          ) : filteredMembers.length === 0 ? (
            <EmptyState
              variant="filtered"
              illustration="search"
              title={t('consoleUx.common.noMatchesTitle')}
              description={t('consoleUx.common.noMatchesDesc')}
              className="m-4"
              onClearFilters={() => { setSearch(''); setRoleFilter('all') }}
            />
          ) : (
            <div className="p-4">
              <div className="hidden sm:block">
                <Table<OrgMember>
                  caption={t('members.listTitle')}
                  ariaLabel={t('members.listTitle')}
                  columns={columns}
                  data={filteredMembers}
                  density="compact"
                  getRowId={(row) => row.userId}
                  emptyText={t('common.noData')}
                />
              </div>
              <div className="space-y-3 sm:hidden">
                {filteredMembers.map((m) => (
                  <div key={m.userId} className="border border-enterprise-border bg-enterprise-surface p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-enterprise-text">{memberName(m)}</span>
                      {m.userId === user?.id ? <Badge variant="outline" className="px-1.5 py-0">{t('members.you')}</Badge> : null}
                      <span className="ml-auto">{roleControl(m)}</span>
                    </div>
                    <p className="mt-1.5 break-all font-mono text-xs tabular-nums text-enterprise-muted">{m.user?.email || t('members.noEmail')}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <CopyableId id={m.userId} />
                      <span className="font-mono text-xs tabular-nums text-enterprise-muted">{joinedLabel(m)}</span>
                    </div>
                    {canManage ? <div className="mt-3 flex justify-end">{removeButton(m, 'h-9 text-xs tabular-nums')}</div> : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog open={!!inviteOrg && inviteOrg === activeOrgId && canManage} onOpenChange={() => setInviteOrg(null)}
        title={t('members.inviteTitle')} description={`${trimmedInvite} · ${t(`members.role.${inviteRole}`)} · ${permission}`}
        variant="default" loading={invite.isPending} onConfirm={() => {
          if (inviteOrg === activeOrgId && (inviteRole !== 'owner' || isOwner)) {
            setInviteOrg(null)
            invite.mutate({ userId: trimmedInvite, role: inviteRole })
          }
        }} />
      <ConfirmDialog
        open={!!confirmRole}
        onOpenChange={(open) => { if (!open) setConfirmRole(null) }}
        title={t('members.roleChangeTitle')}
        description={t('members.roleChangeDesc', {
          name: confirmRole ? memberName(confirmRole.member) : '',
          role: confirmRole ? t(`members.role.${confirmRole.role}`) : '',
        })}
        confirmText={t('common.confirm')}
        cancelText={t('common.cancel')}
        variant="default"
        loading={changeRole.isPending}
        onConfirm={() => { if (confirmRole) changeRole.mutate({ userId: confirmRole.member.userId, role: confirmRole.role }) }}
        onCancel={() => setConfirmRole(null)}
      />

      <ConfirmDialog
        open={!!confirmRemove}
        onOpenChange={(open) => { if (!open) setConfirmRemove(null) }}
        title={t('members.removeTitle')}
        description={t('members.removeDesc', { name: confirmRemove ? memberName(confirmRemove) : '' })}
        confirmText={t('members.remove')}
        cancelText={t('common.cancel')}
        variant="destructive"
        loading={remove.isPending}
        onConfirm={() => { if (confirmRemove) remove.mutate(confirmRemove.userId) }}
        onCancel={() => setConfirmRemove(null)}
      />
    </BlueprintShell>
  )
}
