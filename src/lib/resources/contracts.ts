import { apiFetch } from '@/lib/api'
import type { components } from '@/types/openapi'

export type ContractOrder = components['schemas']['ContractOrder']
export type ContractBalance = components['schemas']['ContractBalance']
export type ContractBalanceEntry = components['schemas']['ContractBalanceEntry']
export type CreateOrderInput = components['schemas']['CreateContractOrderInput']
export type CheckoutSession = components['schemas']['CheckoutSession']

export type ContractBalanceEntryKind = 'topup' | 'order-payment' | 'grant'
export type ContractBalanceEntryView = ContractBalanceEntry & { kind?: ContractBalanceEntryKind }

export type OrdersWire = { orders: ContractOrder[] }
export type OrderWire = { order: ContractOrder }
export type OrderCheckoutWire = { checkout: CheckoutSession }
export type BalanceWire = { balance: ContractBalance | null; grantCents?: number }
export type BalanceEntriesWire = { entries: ContractBalanceEntryView[] }

export const contractsKeys = {
  all: (orgId: string | null) => ['contracts', orgId] as const,
  orders: (orgId: string | null) => ['contracts', orgId, 'orders'] as const,
  balance: (orgId: string | null) => ['contracts', orgId, 'balance'] as const,
  entries: (balanceId: string) => (orgId: string | null) => ['contracts', orgId, 'balance', balanceId, 'entries'] as const,
}

export async function fetchOrders(orgId: string): Promise<ContractOrder[]> {
  return (await apiFetch<OrdersWire>('/orders', { orgId })).orders
}

export async function createOrder(orgId: string, input: CreateOrderInput): Promise<ContractOrder> {
  return (await apiFetch<OrderWire>('/orders', { method: 'POST', orgId, body: JSON.stringify(input) })).order
}

export async function cancelOrder(orgId: string, orderId: string): Promise<ContractOrder> {
  return (await apiFetch<OrderWire>(`/orders/${orderId}/cancel`, { method: 'POST', orgId })).order
}

export async function createOrderCheckout(
  orgId: string,
  input: { orderId: string; successUrl: string; cancelUrl: string },
): Promise<CheckoutSession> {
  return (await apiFetch<OrderCheckoutWire>('/billing/order-checkout', {
    method: 'POST',
    orgId,
    body: JSON.stringify(input),
  })).checkout
}

export async function fetchBalance(orgId: string): Promise<{ balance: ContractBalance | null; grantCents: number }> {
  const res = await apiFetch<BalanceWire>('/balances', { orgId })
  return { balance: res.balance, grantCents: res.grantCents ?? 0 }
}

export async function fetchBalanceEntries(orgId: string, balanceId: string): Promise<ContractBalanceEntryView[]> {
  return (await apiFetch<BalanceEntriesWire>(`/balances/${balanceId}/entries`, { orgId })).entries
}
