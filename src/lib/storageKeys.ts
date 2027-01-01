
const NS = 'togence:'

export const SK = {
  activeOrg: `${NS}active-org`,
  locale: `${NS}locale`,
  theme: `${NS}theme`,
  navCollapsed: `${NS}nav-collapsed`,
  deployExpert: `${NS}deploy-expert`,
  trainingAdvanced: `${NS}training-advanced`,
  playgroundAdvanced: `${NS}playground-advanced`,
  landingAnnouncementClosed: `${NS}landing-announcement`,
  landingScroll: `${NS}landing-scroll`,
  announcementBannerDismissed: `${NS}announcement-banner`,
  acquisitionEntry: `${NS}acq-entry`,
  acquisitionSource: `${NS}acq-source`,
  acquisitionRef: `${NS}acq-ref`,
  topupBaselineCents: `${NS}topup-baseline-cents`,
  storeVersion: `${NS}store-version`,
} as const

export const TENANT_KEY_PREFIXES = [`${NS}api-key:`, `${NS}mpu:`, `${NS}deploy-draft:`, `${NS}review:`] as const
export const reviewKey = (orgId: string, runId: string) => `${NS}review:${orgId}:${runId}`

export const apiKeyKey = (orgId: string) => `${NS}api-key:${orgId}` as const
export const deployDraftKey = (orgId: string) => `${NS}deploy-draft:${orgId}` as const
export const mpuKey = (sha256: string) => `${NS}mpu:${sha256}` as const
export const refBoundKey = (orgId: string) => `${NS}ref-bound:${orgId}` as const

const STORE_VERSION = '2'


const V0_CARRY: ReadonlyArray<readonly [string, string]> = [
  ['activeOrgId', SK.activeOrg],
  ['theme', SK.theme],
  ['locale', SK.locale],
]
const V0_DROP = [
  'nav:collapsed',
  'deployments_expert',
  'training_advanced',
  'playground_advanced_open',
  'acquisition:entry',
  'acquisition:entry:source',
  'landing_announcement_closed',
]
const V0_DROP_PREFIX = ['inference_api_key:', 'upload:mpu:', 'acquisition:grant:']

const V1_DROP_PREFIX = [`${NS}grant:`]

export function migrateLegacyStorage(): void {
  try {
    if (typeof window === 'undefined' || localStorage.getItem(SK.storeVersion) === STORE_VERSION) return
    const fromV0 = localStorage.getItem(SK.storeVersion) === null
    if (fromV0) {
      for (const [from, to] of V0_CARRY) {
        const v = localStorage.getItem(from)
        if (v !== null && localStorage.getItem(to) === null) localStorage.setItem(to, v)
        localStorage.removeItem(from)
      }
      for (const store of [localStorage, sessionStorage]) {
        for (const k of V0_DROP) store.removeItem(k)
        for (const k of Object.keys(store)) {
          if (V0_DROP_PREFIX.some((p) => k.startsWith(p))) store.removeItem(k)
        }
      }
    }
    for (const store of [localStorage, sessionStorage]) {
      for (const k of Object.keys(store)) {
        if (V1_DROP_PREFIX.some((p) => k.startsWith(p))) store.removeItem(k)
      }
    }
    localStorage.setItem(SK.storeVersion, STORE_VERSION)
  } catch {
  }
}

migrateLegacyStorage()
