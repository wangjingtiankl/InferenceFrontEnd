// Resource module — invoice requests (/billing/invoice-requests). React-free.
// Product-owned `invoicing` module routes (deliberately NOT /billing/invoices —
// the framework @saaskit/module-billing owns that URL for its provider-invoice
// listing). These are product routes with no :id/:orgId path params, so
// apiFetch's `orgId` query option IS the right call here (unlike
// src/lib/resources/members.ts, whose orgId travels in the PATH).
// Hand-written contract (verified against the control-plane invoicing module) —
// do not sync these shapes from openapi.yaml.
// Post-envelope wire shapes (ok() = {success, data}): GET ok({ invoices }) →
// dig .invoices → Invoice[]; POST ok({ invoice }) → dig .invoice → Invoice.
import { apiFetch } from '@/lib/api'

export type InvoiceTitleType = 'personal' | 'company'
export type InvoiceStatus = 'requested' | 'issued' | 'voided'

/** One billing_invoice_ledger row (camelCase projection of the invoicing module's
 *  listInvoices). `amountCents`/`invoiceNumber` stay null until the human back
 *  office issues the invoice — the console renders "—" until then. Dates are ISO
 *  strings; `issuedAt` only set once issued. */
export type Invoice = {
  id: string
  orgId: string
  userId: string
  outTradeNo: string
  titleType: InvoiceTitleType
  title: string
  taxId: string | null
  amountCents: number | null
  invoiceNumber: string | null
  status: InvoiceStatus
  createdAt: string
  updatedAt: string
  issuedAt: string | null
}

export type RequestInvoiceInput = {
  /** 支付宝账单里的 商户订单号 (out_trade_no) — v1 has no trades-history endpoint. */
  outTradeNo: string
  titleType: InvoiceTitleType
  title: string
  /** Required when titleType='company' (backend Zod: 400 otherwise). */
  taxId?: string
}

export const invoicesKeys = {
  list: ['invoice-requests'] as unknown[],
}

/** GET /billing/invoice-requests — this org's invoice ledger, newest first. */
export async function fetchInvoices(orgId: string): Promise<Invoice[]> {
  return (await apiFetch<{ invoices: Invoice[] }>('/billing/invoice-requests', { orgId })).invoices
}

/** POST /billing/invoice-requests → the created `requested` row. Errors:
 *  404 invoicing.TRADE_NOT_FOUND (nonexistent OR another org's trade — same
 *  code, no existence leak), 400 invoicing.TRADE_NOT_CONFIRMED (trade not
 *  settled), 409 invoicing.INVOICE_ALREADY_REQUESTED, 400 core.INVALID_ARGUMENT
 *  (Zod: company title without taxId, invalid titleType). */
export async function requestInvoice(orgId: string, input: RequestInvoiceInput): Promise<Invoice> {
  return (await apiFetch<{ invoice: Invoice }>('/billing/invoice-requests', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })).invoice
}
