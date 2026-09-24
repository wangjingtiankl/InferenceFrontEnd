import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { ApiError, formatApiError } from '@/lib/api'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { reservationKeys, fetchReservations, createReservation, cancelReservation } from '@/lib/resources/reservations'
import { contractsKeys } from '@/lib/resources/contracts'
import type { PoolReservation } from '@/lib/resources/reservations'
import { fetchGpuCatalogEntries, gpuKeys } from '@/lib/resources/gpu'
import { RESERVATION_CANCELLABLE_STATES } from '@/lib/states'
import { formatDateTimeLocale } from '@/lib/unwrap'
import { formatPrice } from '@/lib/format'
import { useLocale } from '@/stores/locale'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { Badge, stateBadge, humanStateLabel } from '@/components/ui/badge'
import type { BadgeVariant } from '@/components/ui/badge'
import { Table } from '@/components/ui/table'
import type { Column } from '@/components/ui/table'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { CopyableId } from '@/components/CopyableId'
import { BlueprintShell } from '@/components/blueprint'
import { PageHeader } from '@/components/PageHeader'
import { ListError, ListSkeleton, ListEmpty, EmptyState } from '@/components/ui/list-row'
import { ChevronDown } from '@/components/ui/icon'

type TranslateFn = (key: string, opts?: Record<string, unknown>) => string

/** pool-management error codes → humanized copy (RESERVATION_* family). */
function humanizeReservationError(e: unknown, t: TranslateFn, fallback: string): string {
  const code = e instanceof ApiError ? e.code : ''
  if (code.includes('RESERVATION_INVALID_WINDOW')) return t('reservations.errors.invalidWindow')
  if (code.includes('RESERVATION_GPU_TYPE_UNPRICED')) return t('reservations.errors.unpriced')
  if (code.includes('RESERVATION_CAPACITY_UNFILLABLE')) return t('reservations.errors.unfillable')
  if (code.includes('RESERVATION_IDEMPOTENCY_CONFLICT')) return t('reservations.errors.idempotencyConflict')
  if (code.includes('RESERVATION_INVALID_STATE')) return t('reservations.errors.invalidState')
  if (code.includes('RESERVATION_NOT_FOUND')) return t('reservations.errors.notFound')
  return formatApiError(e, fallback)
}

/** datetime-local input value → ISO string, or null when empty/invalid. */
function localToIso(raw: string): string | null {
  if (!raw) return null
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** The full-window charge the purchase draws down (price × nodes × hours). */
function reservationChargeCny(r: PoolReservation): number {
  const hours = (new Date(r.endsAt).getTime() - new Date(r.startsAt).getTime()) / 3_600_000
  return r.priceCnyPerGpuHour * r.nodeCount * hours
}

// State pills: semantic color on the TEXT inside an outline badge — keeps the
// stateBadge() meaning but drops the saturated fill. Nested span (not a
// className override) so the color wins regardless of CSS order.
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

/**
 * 预留容量（/reservations）— Reserved Capacity 购买/列表/取消（issue 10,
 * ADR-0029）。购买即按整个窗口全额扣款（contract-settlement drawdown），
 * 取消不退款（AWS RI 惯例）；幂等键由 console 每次购买铸一个 UUID。
 */
export function Reservations() {
  const { t } = useTranslation()
  const tr = t as unknown as TranslateFn
  const { locale } = useLocale()
  const { activeOrgId, orgs, error: orgsError, refresh: refreshOrgs } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  const [gpuType, setGpuType] = useState('')
  const [nodeCount, setNodeCount] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [createErr, setCreateErr] = useState<string | null>(null)
  const [cancelErr, setCancelErr] = useState<string | null>(null)
  const [confirmCancel, setConfirmCancel] = useState<PoolReservation | null>(null)
  // 购买表单默认收起 — 空预留列表时自动展开
  const [formOpen, setFormOpen] = useState(false)

  const reservations = useOrgQuery(reservationKeys.list, (orgId) => fetchReservations(orgId))
  const catalog = useOrgQuery(gpuKeys.catalog, (orgId) => fetchGpuCatalogEntries(orgId))

  // 空预留列表自动展开购买面板，给出明显入口（canonical 列表为主区）
  useEffect(() => {
    if (reservations.isSuccess && (reservations.data ?? []).length === 0) setFormOpen(true)
  }, [reservations.isSuccess, reservations.data])

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: reservationKeys.all(activeOrgId) })
    // The purchase draws down the prepaid pool — refresh the ledger surfaces.
    void qc.invalidateQueries({ queryKey: contractsKeys.all(activeOrgId) })
  }

  const create = useOrgMutation((orgId, input: Parameters<typeof createReservation>[1]) => createReservation(orgId, input), {
    onSuccess: () => {
      setNodeCount('')
      setStartsAt('')
      setEndsAt('')
      setCreateErr(null)
      setFormOpen(false)
      invalidate()
      toast({ variant: 'success', title: t('reservations.toasts.createdTitle'), description: t('reservations.toasts.createdDesc') })
    },
    onError: (e) => {
      const msg = humanizeReservationError(e, tr, t('reservations.errors.failedToCreate'))
      setCreateErr(msg)
      toast({ variant: 'error', title: t('reservations.errors.failedToCreate'), description: msg })
    },
  })

  const cancel = useOrgMutation((orgId, reservationId: string) => cancelReservation(orgId, reservationId), {
    onSuccess: () => {
      setConfirmCancel(null)
      invalidate()
      toast({ variant: 'success', title: t('reservations.toasts.cancelledTitle'), description: t('reservations.toasts.cancelledDesc') })
    },
    onError: (e) => {
      setConfirmCancel(null)
      const msg = humanizeReservationError(e, tr, t('reservations.errors.failedToCancel'))
      setCancelErr(msg)
      toast({ variant: 'error', title: t('reservations.errors.failedToCancel'), description: msg })
    },
  })

  const startIso = localToIso(startsAt)
  const endIso = localToIso(endsAt)
  const nodesNum = nodeCount.trim() ? Math.floor(Number(nodeCount)) : 0
  const createReady = gpuType.length > 0 && nodesNum >= 1 && startIso !== null && endIso !== null

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!createReady || create.isPending || startIso === null || endIso === null) return
    create.mutate({
      gpuType,
      nodeCount: nodesNum,
      startsAt: startIso,
      endsAt: endIso,
      // One key per purchase attempt — a retry of THIS submit replays the
      // committed row; a new form submit mints a new key (a real second buy).
      idempotencyKey: crypto.randomUUID(),
    })
  }

  const columns: Column<PoolReservation>[] = useMemo(
    () => [
      {
        id: 'id',
        header: t('reservations.table.reservation'),
        cell: (r) => <CopyableId id={r.id} />,
      },
      {
        id: 'gpu',
        header: t('reservations.table.gpu'),
        cell: (r) => (
          <span className="font-mono text-enterprise-text">
            {r.gpuType} <span className="text-enterprise-muted">×{r.nodeCount}</span>
          </span>
        ),
      },
      {
        id: 'window',
        header: t('reservations.table.window'),
        cell: (r) => (
          <span className="font-mono text-enterprise-muted">
            {formatDateTimeLocale(r.startsAt, locale)} → {formatDateTimeLocale(r.endsAt, locale)}
          </span>
        ),
      },
      {
        id: 'price',
        header: t('reservations.table.price'),
        cell: (r) => (
          <span className="whitespace-nowrap tabular-nums text-enterprise-muted">
            <span className="font-mono">{formatPrice(r.priceCnyPerGpuHour, { locale })}</span>
            {t('reservations.perGpuHour')}
          </span>
        ),
      },
      {
        id: 'charge',
        header: t('reservations.table.charge'),
        cell: (r) => <span className="whitespace-nowrap font-mono tabular-nums text-enterprise-text">{formatPrice(reservationChargeCny(r), { locale })}</span>,
      },
      {
        id: 'state',
        header: t('reservations.table.state'),
        cell: (r) => (
          // 分工:徽标=生命周期状态,纯文字=窗口信息(不再叠第二枚徽标)
          <div className="flex items-center gap-1.5">
            <Badge variant="outline" className="px-1.5 py-0">
              <span className={statePillTextClass(r.state, 'reservation')}>
                {humanStateLabel(r.state, { t: tr, domain: 'reservation' }).label}
              </span>
            </Badge>
            {r.windowActive ? (
              <span className="text-xs text-enterprise-muted">{t('reservations.inWindow')}</span>
            ) : null}
          </div>
        ),
      },
      {
        id: 'created',
        header: t('reservations.table.created'),
        cell: (r) => <span className="font-mono text-enterprise-muted">{formatDateTimeLocale(r.createdAt, locale)}</span>,
      },
      {
        id: 'actions',
        header: t('reservations.table.actions'),
        headerClassName: 'text-right',
        cellClassName: 'text-right whitespace-nowrap',
        cell: (r) =>
          RESERVATION_CANCELLABLE_STATES.has(r.state) ? (
            <Button variant="outline" size="sm" onClick={() => { setCancelErr(null); setConfirmCancel(r) }} className="text-xs">
              {t('reservations.cancel')}
            </Button>
          ) : null,
      },
    ],
    [t, tr, locale],
  )

  const reservationRows = reservations.data ?? []

  // Org list fetch failed with nothing usable cached — retry before any
  // org-scoped content; a stale-but-usable orgs list is not blocked.
  if (!activeOrgId || (orgsError && orgs.length === 0)) {
    return (
      <BlueprintShell>
        <div className="space-y-0">
          <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
            <PageHeader titleKey="reservations.title" descriptionKey="reservations.description" />
          </div>
          <div className="p-4">
            {orgsError ? (
              <ListError message={orgsError} onRetry={refreshOrgs} />
            ) : (
            <EmptyState
              illustration="generic"
              title={t('reservations.selectOrg')}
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

  return (
    <BlueprintShell>
      <div className="space-y-0">
        {/* header — title + count + purchase CTA */}
        <div className="border-b border-enterprise-border bg-enterprise-surface px-4 py-4">
          <PageHeader
            titleKey="reservations.title"
            descriptionKey="reservations.description"
            actions={
              <>
                <Badge variant="outline" className="shrink-0 font-mono text-xs tabular-nums">
                  {t('reservations.count', { count: reservationRows.length })}
                </Badge>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setFormOpen((v) => !v)}
                  aria-expanded={formOpen}
                  aria-controls="reservations-create-panel"
                  className="shrink-0 gap-1.5"
                >
                  {formOpen ? t('reservations.createCollapse') : t('reservations.createTitle')}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${formOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
              </>
            }
          />
        </div>

        {/* purchase — collapsible panel；空预留列表时自动展开。购买即按整个窗口全额扣款 */}
        {formOpen ? (
          <div id="reservations-create-panel" className="border-b border-enterprise-border bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('reservations.createTitle')}</h2>
              <p className="text-xs tabular-nums text-enterprise-muted">{t('reservations.createSubtitle')}</p>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="res-gpu" className="text-xs tracking-wide">
                    {t('reservations.form.gpuType')}
                  </Label>
                  <Select id="res-gpu" value={gpuType} onChange={(e) => setGpuType(e.target.value)} className="w-full">
                    <option value="">{t('reservations.form.gpuTypePlaceholder')}</option>
                    {(catalog.data ?? []).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="res-nodes" className="text-xs tracking-wide">
                    {t('reservations.form.nodeCount')}
                  </Label>
                  <Input
                    id="res-nodes"
                    type="number"
                    min="1"
                    step="1"
                    value={nodeCount}
                    onChange={(e) => setNodeCount(e.target.value)}
                    placeholder={t('reservations.form.nodeCountPlaceholder')}
                    className="font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="res-start" className="text-xs tracking-wide">
                    {t('reservations.form.startsAt')}
                  </Label>
                  <Input
                    id="res-start"
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    className="font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="res-end" className="text-xs tracking-wide">
                    {t('reservations.form.endsAt')}
                  </Label>
                  <Input
                    id="res-end"
                    type="datetime-local"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                    className="font-mono text-xs tabular-nums"
                  />
                </div>
              </div>
              <p className="text-xs text-enterprise-muted">{t('reservations.chargeHint')}</p>
              <div className="flex items-center gap-3">
                <Button type="submit" loading={create.isPending} disabled={!createReady}>
                  {t('reservations.purchase')}
                </Button>
                {!createReady ? (
                  <span className="text-xs text-enterprise-muted">{t('reservations.fillRequiredHint')}</span>
                ) : null}
              </div>
              {createErr && <ListError message={createErr} className="mt-3" />}
            </form>
          </div>
        ) : null}

        {/* reservation list */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-enterprise-border bg-enterprise-surface px-4 py-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-enterprise-text">{t('reservations.listTitle')}</h2>
              <span className="text-xs text-enterprise-muted">{t('reservations.listSubtitle')}</span>
            </div>
            <span className="text-xs tabular-nums text-enterprise-muted">{t('reservations.count', { count: reservationRows.length })}</span>
          </div>

          {cancelErr ? (
            <div className="border-b border-enterprise-border p-4">
              <ListError message={cancelErr} />
            </div>
          ) : null}

          {reservations.isLoading ? (
            <div className="p-4">
              <ListSkeleton count={3} />
            </div>
          ) : reservations.isError ? (
            <div className="p-4">
              <ListError
                message={formatApiError(reservations.error, t('reservations.errors.failedToLoad'))}
                onRetry={() => void reservations.refetch()}
              />
            </div>
          ) : reservationRows.length === 0 ? (
            <div className="p-4">
              <ListEmpty
                illustration="generic"
                title={t('reservations.empty')}
                action={
                  <Button size="sm" variant="outline" className="rounded-full" onClick={() => setFormOpen(true)}>
                    {t('reservations.purchase')}
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="p-4">
              <Table
                caption={t('reservations.tableCaption')}
                columns={columns}
                data={reservationRows}
                density="compact"
                emptyText={t('reservations.empty')}
                getRowId={(r) => r.id}
              />
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmCancel(null)
        }}
        title={t('reservations.cancelTitle')}
        description={t('reservations.cancelDescription', { charge: confirmCancel ? formatPrice(reservationChargeCny(confirmCancel), { locale }) : '' })}
        confirmText={t('reservations.cancel')}
        cancelText={t('common.cancel')}
        variant="destructive"
        loading={cancel.isPending}
        onConfirm={() => {
          if (confirmCancel) cancel.mutate(confirmCancel.id)
        }}
      />
    </BlueprintShell>
  )
}
