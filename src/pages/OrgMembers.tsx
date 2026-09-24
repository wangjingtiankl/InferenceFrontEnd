import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useAuth } from '@/stores/auth'
import { ApiError, formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { membersKeys, fetchOrgSummary, fetchOrgMembers, addMember, updateMemberRole, removeMember } from '@/lib/resources/members'
import { formatDateLocale, shortId } from '@/lib/unwrap'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell } from '@/components/blueprint'
import { PageHeader } from '@/components/PageHeader'
import { ListError, ListSkeleton, ListEmpty, EmptyState } from '@/components/ui/list-row'
import { ChevronDown } from '@/components/ui/icon'
import type { OrgMember, OrgMemberRole } from '@/types/api'

type TranslateFn = (key: string, opts?: Record<string, unknown>) => string

// Role badge palette — existing Badge variants only (no new state colors).
const ROLE_VARIANT: Record<OrgMemberRole, 'default' | 'info' | 'secondary'> = {
  owner: 'default',
  admin: 'info',
  member: 'secondary',
}

/**
 * Map org-member error codes to humanized copy. The backend wraps control-plane
 * errors as {success:false, error:{code,message}} — parseError surfaces those as
 * ApiError carrying `code` (GatewayApiError is reserved for the /v1/* gateway
 * shape with error.type).
 * org.* mappings live here (authErrors.ts is strictly auth-scoped by design).
 */
function humanizeMemberError(e: unknown, t: TranslateFn, fallback: string): string {
  const code = e instanceof ApiError ? e.code : ''
  if (code.includes('ALREADY_MEMBER')) return t('members.errors.alreadyMember')
  if (code.includes('LAST_OWNER')) return t('members.errors.lastOwner')
  if (code.includes('USER_NOT_FOUND')) return t('members.errors.userNotFound')
  if (code.includes('NOT_A_MEMBER')) return t('members.errors.notAMember')
  return formatApiError(e, fallback)
}

/**
 * 组织成员（/members）— 列表 / 邀请 / 改角色 / 移除。
 * 已知后端缺口（框架代码，勿在前端修）：成员变更路由只挂 requireUser，
 * 不校验调用者角色。因此本页在 UI 层自行把关 —— 邀请表单、角色下拉、移除按钮
 * 仅在 myRole ∈ {owner, admin} 时渲染；普通成员看到只读表格。后端补上角色
 * 校验后此门禁语义不变（后端 409/404 仍按 members.errors.* 透出）。
 */
export function OrgMembers() {
  const { t } = useTranslation()
  const tr = t as unknown as TranslateFn
  const { locale } = useLocale()
  const { activeOrgId, orgs, error: orgsError, refresh: refreshOrgs } = useOrg()
  const { user } = useAuth()
  const qc = useQueryClient()
  const { toast } = useToast()

  const [inviteUserId, setInviteUserId] = useState('')
  const [inviteRole, setInviteRole] = useState<OrgMemberRole>('member')
  const [inviteErr, setInviteErr] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<OrgMember | null>(null)
  const [confirmRole, setConfirmRole] = useState<{ member: OrgMember; role: OrgMemberRole } | null>(null)
  // 邀请表单默认收起 — 空成员列表时自动展开
  const [formOpen, setFormOpen] = useState(false)

  const summary = useOrgQuery(membersKeys.summary, (orgId) => fetchOrgSummary(orgId))
  const list = useOrgQuery(membersKeys.list, (orgId) => fetchOrgMembers(orgId))

  const myRole = summary.data?.myRole ?? null
  // UI-level role gate — see file comment (backend does not enforce the caller's role yet).
  const canManage = myRole === 'owner' || myRole === 'admin'

  const members = (list.data ?? []) as OrgMember[]

  // 空成员列表自动展开邀请面板，给出明显入口（canonical 列表为主区）
  useEffect(() => {
    if (canManage && list.isSuccess && members.length === 0) setFormOpen(true)
  }, [canManage, list.isSuccess, members.length])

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
        const msg = humanizeMemberError(e, tr, t('members.errors.failedToInvite'))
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
        const msg = humanizeMemberError(e, tr, t('members.errors.failedToUpdateRole'))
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
      const msg = humanizeMemberError(e, tr, t('members.errors.failedToRemove'))
      toast({ variant: 'error', title: t('members.errors.failedToRemove'), description: msg })
    },
  })

  // Org list fetch failed with nothing usable cached — retry before any
  // org-scoped content; a stale-but-usable orgs list is not blocked.
  if (!activeOrgId || (orgsError && orgs.length === 0)) {
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader titleKey="members.title" descriptionKey="members.description" />
          </div>
          <div className="p-4">
            {orgsError ? (
              <ListError message={orgsError} onRetry={refreshOrgs} />
            ) : (
            <EmptyState
              illustration="generic"
              title={t('members.selectOrg')}
              description={t('members.selectOrgHint')}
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
            )}
          </div>
        </div>
      </BlueprintShell>
    )
  }

  const trimmedInvite = inviteUserId.trim()

  const joinedLabel = (m: OrgMember): string => {
    try {
      return formatDateLocale(m.joinedAt, locale)
    } catch {
      return m.joinedAt
    }
  }

  /**
   * UI 层安全闸（后端暂不校验调用者角色，见文件头注释）：
   * - 所有者行完全锁定 — 角色不可改、不可移除（含最后一位所有者自保）。
   * - 自己不能移除自己 — 非所有者自移除同样挡住。
   */
  const roleEditable = (m: OrgMember): boolean => canManage && m.role !== 'owner'
  const rolePending = (m: OrgMember): boolean =>
    changeRole.isPending && changeRole.variables?.userId === m.userId
  const removeBlockReason = (m: OrgMember): string | null => {
    if (m.role === 'owner') return t('members.ownerLocked')
    if (m.userId === user?.id) return t('members.cannotRemoveSelf')
    return null
  }

  /** 角色值只出现一次：可编辑行渲染行内 select，锁定/只读行渲染 badge。
   *  改角色是权限动作 — select 变更不直接 mutate，先开 ConfirmDialog。 */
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
        <option value="owner">{t('members.role.owner')}</option>
        <option value="admin">{t('members.role.admin')}</option>
        <option value="member">{t('members.role.member')}</option>
      </Select>
    ) : (
      <Badge
        variant={ROLE_VARIANT[m.role]}
        className="px-1.5 py-0"
        title={canManage && m.role === 'owner' ? t('members.ownerLocked') : undefined}
      >
        {t(`members.role.${m.role}`)}
      </Badge>
    )

  /** 移除是破坏性操作 — 危险样式 + ConfirmDialog 二次确认；禁用原因挂在包裹 span 的 title 上（disabled button 不触发鼠标事件）。 */
  const removeButton = (m: OrgMember, className?: string) => {
    const reason = removeBlockReason(m)
    const btn = (
      <Button
        variant="destructive"
        size="sm"
        disabled={!!reason}
        onClick={() => {
          setConfirmRemove(m)
        }}
        className={className}
      >
        {t('members.remove')}
      </Button>
    )
    return reason ? (
      <span title={reason} className="inline-flex">
        {btn}
      </span>
    ) : (
      btn
    )
  }

  const columns: Column<OrgMember>[] = [
    {
      id: 'member',
      header: t('members.table.member'),
      cell: (m) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-enterprise-text">{memberName(m)}</span>
          {m.userId === user?.id ? (
            <Badge variant="outline" className="px-1.5 py-0">{t('members.you')}</Badge>
          ) : null}
          <CopyableId id={m.userId} />
        </div>
      ),
    },
    {
      id: 'email',
      header: t('members.table.email'),
      cell: (m) => {
        const email = m.user?.email || t('members.noEmail')
        return (
          <span className="block max-w-[16rem] truncate font-mono text-enterprise-muted" title={m.user?.email || undefined}>
            {email}
          </span>
        )
      },
    },
    {
      id: 'role',
      header: t('members.table.role'),
      cell: (m) => roleControl(m),
    },
    {
      id: 'joined',
      header: t('members.table.joined'),
      cell: (m) => <span className="font-mono text-enterprise-muted">{joinedLabel(m)}</span>,
    },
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
    if (!trimmedInvite || invite.isPending) return
    invite.mutate({ userId: trimmedInvite, role: inviteRole })
  }

  const memberCount = summary.data?.memberCount ?? members.length

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + member count + invite CTA（canManage 门控） */}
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
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </Button>
                ) : null}
              </>
            }
          />
        </div>

        {/* read-only notice — non-manager sees the reason the CTA/panel is absent */}
        {!canManage ? (
          <div className="border-b border-enterprise-border bg-enterprise-bg px-4 py-3">
            <p className="text-xs tabular-nums text-enterprise-muted">{t('members.readOnlyHint')}</p>
          </div>
        ) : null}

        {/* invite — collapsible panel（owner/admin only, UI-level gate）；空成员列表时自动展开 */}
        {canManage && formOpen ? (
          <div id="members-invite-panel" className="border-b border-enterprise-border bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('members.inviteTitle')}</h2>
              <p className="text-xs tabular-nums text-enterprise-muted">{t('members.inviteSubtitle')}</p>
            </div>
            <form onSubmit={handleInviteSubmit} className="mt-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="member-user-id" className="text-xs tabular-nums tracking-wide">
                    {t('members.userIdLabel')}
                  </Label>
                  <Input
                    id="member-user-id"
                    value={inviteUserId}
                    onChange={(e) => setInviteUserId(e.target.value)}
                    placeholder={t('members.userIdPlaceholder')}
                    maxLength={64}
                    className="font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="member-role" className="text-xs tabular-nums tracking-wide">
                      {t('members.roleLabel')}
                    </Label>
                    <Select
                      id="member-role"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as OrgMemberRole)}
                      className="w-32"
                    >
                      <option value="member">{t('members.role.member')}</option>
                      <option value="admin">{t('members.role.admin')}</option>
                      <option value="owner">{t('members.role.owner')}</option>
                    </Select>
                  </div>
                  <Button type="submit" loading={invite.isPending} disabled={!trimmedInvite}>
                    {t('members.invite')}
                  </Button>
                </div>
              </div>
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

        {/* member list */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('members.listTitle')}</h2>
              <span className="text-xs tabular-nums text-enterprise-muted">
                {t('members.memberCount', { count: memberCount })}
              </span>
            </div>
          </div>

          {list.isLoading ? (
            <div className="p-4">
              <ListSkeleton count={3} />
            </div>
          ) : list.isError ? (
            <div className="p-4">
              <ListError
                message={formatApiError(list.error, t('members.errors.failedToLoad'))}
                onRetry={() => void list.refetch()}
              />
            </div>
          ) : members.length === 0 ? (
            <div className="p-4">
              <ListEmpty
                illustration="generic"
                title={t('common.noData')}
                action={
                  canManage ? (
                    <Button size="sm" variant="outline" className="rounded-full" onClick={() => setFormOpen(true)}>
                      {t('members.inviteTitle')}
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="p-4">
              {/* 桌面：完整表格（横滑渐隐兜底在 Table 组件内） */}
              <div className="hidden sm:block">
                <Table<OrgMember>
                  caption={t('members.listTitle')}
                  ariaLabel={t('members.listTitle')}
                  columns={columns}
                  data={members}
                  density="compact"
                  getRowId={(row) => row.userId}
                  emptyText={t('common.noData')}
                />
              </div>
              {/* 移动：卡片列表 — 角色/移除纵向铺开，操作不再藏进横滑区 */}
              <div className="space-y-3 sm:hidden">
                {members.map((m) => (
                  <div key={m.userId} className="border border-enterprise-border bg-enterprise-surface p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-enterprise-text">{memberName(m)}</span>
                      {m.userId === user?.id ? (
                        <Badge variant="outline" className="px-1.5 py-0">{t('members.you')}</Badge>
                      ) : null}
                      <span className="ml-auto">{roleControl(m)}</span>
                    </div>
                    <p className="mt-1.5 break-all font-mono text-xs tabular-nums text-enterprise-muted">
                      {m.user?.email || t('members.noEmail')}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <CopyableId id={m.userId} />
                      <span className="font-mono text-xs tabular-nums text-enterprise-muted">{joinedLabel(m)}</span>
                    </div>
                    {canManage ? (
                      <div className="mt-3 flex justify-end">{removeButton(m, 'h-9 text-xs tabular-nums')}</div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* role change — permission action, non-destructive confirm */}
      <ConfirmDialog
        open={!!confirmRole}
        onOpenChange={(open) => {
          if (!open) setConfirmRole(null)
        }}
        title={t('members.roleChangeTitle')}
        description={t('members.roleChangeDesc', {
          name: confirmRole ? memberName(confirmRole.member) : '',
          role: confirmRole ? t(`members.role.${confirmRole.role}`) : '',
        })}
        confirmText={t('common.confirm')}
        cancelText={t('common.cancel')}
        variant="default"
        loading={changeRole.isPending}
        onConfirm={() => {
          if (confirmRole) changeRole.mutate({ userId: confirmRole.member.userId, role: confirmRole.role })
        }}
        onCancel={() => setConfirmRole(null)}
      />

      <ConfirmDialog
        open={!!confirmRemove}
        onOpenChange={(open) => {
          if (!open) setConfirmRemove(null)
        }}
        title={t('members.removeTitle')}
        description={t('members.removeDesc', { name: confirmRemove ? memberName(confirmRemove) : '' })}
        confirmText={t('members.remove')}
        cancelText={t('common.cancel')}
        variant="destructive"
        loading={remove.isPending}
        onConfirm={() => {
          if (confirmRemove) remove.mutate(confirmRemove.userId)
        }}
        onCancel={() => setConfirmRemove(null)}
      />
    </BlueprintShell>
  )
}
