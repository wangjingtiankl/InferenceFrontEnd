import {
  publicPriceCents,
  publicTierPrices,
  type PublicTier,
  type PublicTierPrice,
  type PublicWorkload,
} from '@/lib/publicRateCard'

export type StackOption = 'public-api' | 'cloud-self' | 'own-server' | 'none'

export const STACK_OPTIONS: readonly StackOption[] = ['public-api', 'cloud-self', 'own-server', 'none']

export const MACHINE_HOURS_PER_MONTH = 720

export const CALC_ASSUMPTIONS = {
  idleShareOfMachineCost: 0.7,
  loadedEngineerMonthlyCny: 25_000,
  opsFte: 0.25,
  manDayCny: 1_200,
  driverMaintenanceManDays: 2,
  incidentManDays: 1.5,
  coldStartsPerDay: 20,
  coldStartMinutes: 5,
} as const

export const COMPARE_ASSUMPTION_DEFAULTS = {
  machineMonthlyCny: 3_000,
  opsFte: CALC_ASSUMPTIONS.opsFte,
} as const

export interface CalculatorInput {
  stack: StackOption
  workload: PublicWorkload
  selfHost: {
    machineMonthlyCny: number | null
  }
  tier: PublicTier
}

export interface SelfHostLine {
  key: string
  cny: number | null
  derived: boolean
}

export interface SelfHostEstimate {
  lines: SelfHostLine[]
  cashTotalCny: number | null
  machineMonthlyCny: number | null
  idleCny: number | null
  opsCny: number
  opsSharePct: number | null
}

export type SelfHostAssumptionOverrides = Partial<{
  idleShareOfMachineCost: number
  loadedEngineerMonthlyCny: number
  opsFte: number
  manDayCny: number
  driverMaintenanceManDays: number
  incidentManDays: number
  coldStartsPerDay: number
  coldStartMinutes: number
}>

export function estimateSelfHostCost(
  machineMonthlyCny: number | null,
  overrides: SelfHostAssumptionOverrides = {},
): SelfHostEstimate {
  const a = { ...CALC_ASSUMPTIONS, ...overrides }
  const laborCny = Math.round(a.loadedEngineerMonthlyCny * a.opsFte)
  const driverCny = a.driverMaintenanceManDays * a.manDayCny
  const incidentCny = a.incidentManDays * a.manDayCny
  const opsCny = laborCny + driverCny + incidentCny
  const hasMachine = machineMonthlyCny !== null
  const idleCny = hasMachine ? Math.round(machineMonthlyCny * a.idleShareOfMachineCost) : null
  const coldStartHoursMonth = a.coldStartsPerDay * (a.coldStartMinutes / 60) * 30
  const coldStartCny = hasMachine
    ? Math.round((machineMonthlyCny / MACHINE_HOURS_PER_MONTH) * coldStartHoursMonth)
    : null
  const cashTotalCny =
    machineMonthlyCny === null || coldStartCny === null
      ? null
      : machineMonthlyCny + opsCny + coldStartCny

  return {
    lines: [
      { key: 'machine', cny: machineMonthlyCny, derived: false },
      { key: 'labor', cny: laborCny, derived: false },
      { key: 'idle', cny: idleCny, derived: true },
      { key: 'driver', cny: driverCny, derived: false },
      { key: 'incident', cny: incidentCny, derived: false },
      { key: 'coldStart', cny: coldStartCny, derived: false },
    ],
    cashTotalCny,
    machineMonthlyCny,
    idleCny,
    opsCny,
    opsSharePct: cashTotalCny === null ? null : Math.round((opsCny / cashTotalCny) * 100),
  }
}

export interface MonthlyComparison {
  workload: PublicWorkload
  machineMonthlyCny: number | null
  tierCents: number | undefined
  packageCents: number | undefined
  tierPrices: PublicTierPrice[]
  selfHost: SelfHostEstimate
  ratio: number | null
}

export function monthlyComparison(
  input: CalculatorInput,
  assumptions: SelfHostAssumptionOverrides = {},
): MonthlyComparison {
  const { workload, tier } = input
  const raw = input.selfHost.machineMonthlyCny
  const machineMonthlyCny =
    typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : null
  const selfHost = estimateSelfHostCost(machineMonthlyCny, assumptions)
  const packageCents = publicPriceCents(workload, 'month')
  const packageCny = packageCents === undefined ? undefined : packageCents / 100
  const cashTotalCny = selfHost.cashTotalCny

  return {
    workload,
    machineMonthlyCny,
    tierCents: publicPriceCents(workload, tier),
    packageCents,
    tierPrices: publicTierPrices(workload),
    selfHost,
    ratio:
      packageCny === undefined || cashTotalCny === null
        ? null
        : cashTotalCny >= packageCny
          ? cashTotalCny / packageCny
          : null,
  }
}

export interface MigrationLeg {
  key: string
  minDays: number
  maxDays: number
}

export interface MigrationEstimate {
  legs: MigrationLeg[]
  minDays: number
  maxDays: number
}

export function estimateMigration(stack: StackOption): MigrationEstimate {
  const table: Record<StackOption, MigrationLeg[]> = {
    'public-api': [
      { key: 'wire', minDays: 0.5, maxDays: 1 },
      { key: 'weights', minDays: 0, maxDays: 0.5 },
      { key: 'accept', minDays: 0.5, maxDays: 1 },
    ],
    none: [
      { key: 'wire', minDays: 0.5, maxDays: 1 },
      { key: 'weights', minDays: 0.5, maxDays: 1 },
      { key: 'accept', minDays: 0.5, maxDays: 1 },
    ],
    'cloud-self': [
      { key: 'wire', minDays: 1, maxDays: 2 },
      { key: 'weights', minDays: 1, maxDays: 2 },
      { key: 'accept', minDays: 1, maxDays: 1.5 },
    ],
    'own-server': [
      { key: 'wire', minDays: 1, maxDays: 2 },
      { key: 'weights', minDays: 2, maxDays: 3 },
      { key: 'accept', minDays: 1, maxDays: 2 },
    ],
  }
  const legs = table[stack]
  return {
    legs,
    minDays: legs.reduce((s, l) => s + l.minDays, 0),
    maxDays: legs.reduce((s, l) => s + l.maxDays, 0),
  }
}
