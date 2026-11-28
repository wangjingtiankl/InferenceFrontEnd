import type { Db } from '../rows'

export type SeedCtx = {
  db: Db
  t: number
  t0: number
  iso: (ms: number) => string
}
