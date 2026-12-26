export const LOW_BALANCE_CENTS = 5_000

export function isLowBalanceCents(balanceCents: number | null | undefined): boolean {
  return typeof balanceCents === 'number' && balanceCents < LOW_BALANCE_CENTS
}
