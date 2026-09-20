import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useOrg } from '@/stores/org'
import { useOrgQuery, useOrgMutation } from '@/lib/queries'
import { formatApiError, ApiError } from '@/lib/api'
import { useToast } from '@/components/ui/toast'
import { invoicesKeys, fetchInvoices, requestInvoice, type InvoiceTitleType } from '@/lib/resources/invoices'

type TranslateFn = (key: string, opts?: Record<string, unknown>) => string

/**
 * Map invoicing.* error codes to humanized copy — same shape as humanizeMemberError:
 * product codes arrive as ApiError carrying `code` (backend wraps them in
 * {success:false, error:{code,message}}). Unmapped codes fall through to
 * formatApiError.
 */
function humanizeInvoiceError(e: unknown, t: TranslateFn, fallback: string): string {
  const code = e instanceof ApiError ? e.code : ''
  if (code.includes('TRADE_NOT_FOUND')) return t('invoices.errors.tradeNotFound')
  if (code.includes('TRADE_NOT_CONFIRMED')) return t('invoices.errors.tradeNotConfirmed')
  if (code.includes('ALREADY_REQUESTED')) return t('invoices.errors.alreadyRequested')
  return formatApiError(e, fallback)
}

export function useInvoiceRequest() {
  const { t } = useTranslation() as unknown as { t: (k: string, o?: unknown) => string }
  const tr = t as unknown as TranslateFn
  const { activeOrgId } = useOrg()
  const qc = useQueryClient()
  const { toast } = useToast()

  const [outTradeNo, setOutTradeNo] = useState('')
  const [titleType, setTitleType] = useState<InvoiceTitleType>('personal')
  const [title, setTitle] = useState('')
  const [taxId, setTaxId] = useState('')
  const [requestErr, setRequestErr] = useState<string | null>(null)

  const list = useOrgQuery(invoicesKeys.list, (orgId) => fetchInvoices(orgId))
  const invoices = list.data ?? []

  const request = useOrgMutation(
    (orgId, vars: { outTradeNo: string; titleType: InvoiceTitleType; title: string; taxId?: string }) =>
      requestInvoice(orgId, vars),
    {
      onSuccess: (invoice) => {
        setOutTradeNo('')
        setTitle('')
        setTaxId('')
        setRequestErr(null)
        void qc.invalidateQueries({ queryKey: invoicesKeys.all(activeOrgId) })
        toast({
          variant: 'success',
          title: t('invoices.toasts.requestedTitle'),
          description: t('invoices.toasts.requestedDesc', { title: invoice.title }),
        })
      },
      onError: (e) => {
        const msg = humanizeInvoiceError(e, tr, t('invoices.errors.failedToRequest'))
        setRequestErr(msg)
        toast({ variant: 'error', title: t('invoices.errors.failedToRequest'), description: msg })
      },
    },
  )

  const trimmedTradeNo = outTradeNo.trim()
  const trimmedTitle = title.trim()
  const trimmedTaxId = taxId.trim()
  // Client-side mirror of the backend Zod rules: company title requires taxId.
  const canSubmit =
    !!trimmedTradeNo && !!trimmedTitle && (titleType === 'personal' || !!trimmedTaxId) && !request.isPending

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!canSubmit) return
    request.mutate({
      outTradeNo: trimmedTradeNo,
      titleType,
      title: trimmedTitle,
      ...(titleType === 'company' ? { taxId: trimmedTaxId } : {}),
    })
  }

  return {
    list,
    invoices,
    outTradeNo,
    setOutTradeNo,
    titleType,
    setTitleType,
    title,
    setTitle,
    taxId,
    setTaxId,
    requestErr,
    request,
    canSubmit,
    handleSubmit,
  }
}
