// Resource module — invoice requests (/billing/invoice-requests). React-free.
// Product-owned `invoicing` module routes (deliberately NOT /billing/invoices —
// the framework @saaskit/module-billing owns that URL for its provider-invoice
// listing). These are product routes with no :id/:orgId path params, so
// apiFetch's `orgId` query option IS the right call here (unlike
// src/lib/resources/members.ts, whose orgId travels in the PATH).
// Types come from the generated openapi.d.ts (InvoiceRequest/RequestInvoiceInput
// schemas). The spec's RequestInvoiceInput is all-optional (outTradeNo XOR
// orderId) — the console only ever submits the trade path (outTradeNo +
// titleType + title).
// Post-envelope wire shapes (ok() = {success, data}): GET ok({ invoices }) →
// dig .invoices → Invoice[]; POST ok({ invoice }) → dig .invoice → Invoice.
import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

/** One billing_invoice_ledger row. `outTradeNo`/`orderId` are XOR on the wire —
 *  `amountCents`/`invoiceNumber` stay null until the human back office issues. */
export type Invoice = components['schemas']['InvoiceRequest']
export type InvoiceTitleType = Invoice['titleType']
export type InvoiceStatus = Invoice['status']
export type RequestInvoiceInput = components['schemas']['RequestInvoiceInput']

/**
 * The wire WRAPPERS — the post-envelope layer each answer is wrapped in.
 * Declared here (not inline at the call site) so the wire contract can be
 * checked against the backend's openapi.yaml: a renamed wrapper key breaks
 * the build instead of reaching the screen as an undefined read. See
 * src/types/wire-contract.ts.
 */
export type InvoicesWire = { invoices: Invoice[] }
export type InvoiceRequestWire = { invoice: Invoice }

// Key contract: [domain, orgId, leaf, ...params] — see OrgQueryKey in @/lib/queries.
export const invoicesKeys = {
  all: (orgId: string | null) => ['invoices', orgId] as const,
  list: (orgId: string | null) => ['invoices', orgId, 'list'] as const,
}

/** GET /billing/invoice-requests — this org's invoice ledger, newest first. */
export async function fetchInvoices(orgId: string): Promise<Invoice[]> {
  return (await apiFetch<InvoicesWire>('/billing/invoice-requests', { orgId })).invoices
}

/** POST /billing/invoice-requests → the created `requested` row. Errors:
 *  404 invoicing.TRADE_NOT_FOUND (nonexistent OR another org's trade — same
 *  code, no existence leak), 400 invoicing.TRADE_NOT_CONFIRMED (trade not
 *  settled), 409 invoicing.INVOICE_ALREADY_REQUESTED, 400 core.INVALID_ARGUMENT
 *  (Zod: company title without taxId, invalid titleType). */
export async function requestInvoice(orgId: string, input: RequestInvoiceInput): Promise<Invoice> {
  return (await apiFetch<InvoiceRequestWire>('/billing/invoice-requests', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })).invoice
}
