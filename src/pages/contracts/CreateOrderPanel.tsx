import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useOrg } from '@/stores/org'
import { explainError } from '@/lib/error-taxonomy'
import { useOrgMutation } from '@/lib/queries'
import { contractsKeys, createOrder, type CreateOrderInput } from '@/lib/resources/contracts'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { ListError } from '@/components/ui/list-row'
import { useToast } from '@/components/ui/toast'
import { useTranslation } from 'react-i18next'

function yuanToCents(raw: string): number | null {
  const n = Number(raw)
  if (!raw.trim() || !Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100)
}

// State pills: semantic color on the TEXT inside an outline badge — keeps the
// stateBadge() meaning but drops the saturated fill (audit: 描边变体优先).

export function CreateOrderPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  const [amountYuan, setAmountYuan] = useState('')
  const [periodDays, setPeriodDays] = useState('')
  const [titleType, setTitleType] = useState<'personal' | 'company'>('company')
  const [title, setTitle] = useState('')
  const [taxId, setTaxId] = useState('')
  const [createErr, setCreateErr] = useState<string | null>(null)

  const create = useOrgMutation((orgId, input: CreateOrderInput) => createOrder(orgId, input), {
    onSuccess: () => {
      setAmountYuan('')
      setPeriodDays('')
      setTitle('')
      setTaxId('')
      setCreateErr(null)
      onClose()
      void qc.invalidateQueries({ queryKey: contractsKeys.all(activeOrgId) })
      toast({ variant: 'success', title: t('contracts.toasts.createdTitle'), description: t('contracts.toasts.createdDesc') })
    },
    onError: (e) => {
      const msg = explainError(e, { t, scope: 'contracts', fallback: t('contracts.errors.failedToCreate') }).message
      setCreateErr(msg)
      toast({ variant: 'error', title: t('contracts.errors.failedToCreate'), description: msg })
    },
  })

  const amountCents = yuanToCents(amountYuan)
  const periodDaysNum = periodDays.trim() ? Math.max(1, Math.floor(Number(periodDays))) : undefined
  const createReady = amountCents !== null && title.trim().length > 0 && (titleType !== 'company' || taxId.trim().length > 0)

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!createReady || create.isPending || amountCents === null) return
    const input: CreateOrderInput = {
      amountCents,
      titleType,
      title: title.trim(),
      ...(titleType === 'company' && taxId.trim() ? { taxId: taxId.trim() } : {}),
      ...(periodDaysNum ? { settlementPeriodDays: periodDaysNum } : {}),
    }
    create.mutate(input)
  }

  if (!open) return null

  return (
          <div id="contracts-create-panel" className="border-b border-enterprise-border bg-enterprise-surface p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold tracking-tight text-enterprise-text">{t('contracts.createTitle')}</h2>
              <p className="text-xs tabular-nums text-enterprise-muted">{t('contracts.createSubtitle')}</p>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="order-amount" className="text-xs tracking-wide">
                    {t('contracts.amountYuan')}
                  </Label>
                  <Input
                    id="order-amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amountYuan}
                    onChange={(e) => setAmountYuan(e.target.value)}
                    placeholder="50000.00"
                    className="font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="order-period" className="text-xs tracking-wide">
                    {t('contracts.periodDays')}
                  </Label>
                  <Input
                    id="order-period"
                    type="number"
                    min="1"
                    step="1"
                    value={periodDays}
                    onChange={(e) => setPeriodDays(e.target.value)}
                    placeholder={t('contracts.periodDaysPlaceholder')}
                    className="text-xs"
                  />
                  <p className="text-xs text-enterprise-muted">{t('contracts.periodDaysHint')}</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="order-title-type" className="text-xs tracking-wide">
                    {t('contracts.titleTypeLabel')}
                  </Label>
                  <Select
                    id="order-title-type"
                    value={titleType}
                    onChange={(e) => setTitleType(e.target.value as 'personal' | 'company')}
                    className="w-full"
                  >
                    <option value="company">{t('contracts.titleType.company')}</option>
                    <option value="personal">{t('contracts.titleType.personal')}</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="order-title" className="text-xs tracking-wide">
                    {t('contracts.invoiceTitle')}
                  </Label>
                  <Input
                    id="order-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={200}
                    className="text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="order-tax" className="text-xs tracking-wide">
                    {t('contracts.taxId')}
                  </Label>
                  <Input
                    id="order-tax"
                    value={taxId}
                    onChange={(e) => setTaxId(e.target.value)}
                    maxLength={64}
                    placeholder={titleType === 'company' ? t('contracts.taxIdRequired') : ''}
                    className="text-xs"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3">
                {!createReady ? (
                  <span className="text-xs text-enterprise-muted">{t('contracts.createRequiredHint')}</span>
                ) : null}
                <Button type="submit" loading={create.isPending} disabled={!createReady}>
                  {t('contracts.createOrder')}
                </Button>
              </div>
              {createErr && <ListError message={createErr} className="mt-3" />}
            </form>
          </div>
  )
}
