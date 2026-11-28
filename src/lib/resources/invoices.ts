import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type Invoice = components['schemas']['InvoiceRequest']
export type InvoiceTitleType = Invoice['titleType']
export type InvoiceStatus = Invoice['status']
export type RequestInvoiceInput = components['schemas']['RequestInvoiceInput']

export type InvoicesWire = { invoices: Invoice[] }
export type InvoiceRequestWire = { invoice: Invoice }

export const invoicesKeys = {
  all: (orgId: string | null) => ['invoices', orgId] as const,
  list: (orgId: string | null) => ['invoices', orgId, 'list'] as const,
}

export async function fetchInvoices(orgId: string): Promise<Invoice[]> {
  return (await apiFetch<InvoicesWire>('/billing/invoice-requests', { orgId })).invoices
}

export async function requestInvoice(orgId: string, input: RequestInvoiceInput): Promise<Invoice> {
  return (await apiFetch<InvoiceRequestWire>('/billing/invoice-requests', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })).invoice
}
