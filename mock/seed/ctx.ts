// Shared seed context — timestamp helpers every domain slice pushes rows with.
// Split from seed.ts (#37).

import type { Db } from '../rows'

export type SeedCtx = {
  db: Db
  t: number
  t0: number
  iso: (ms: number) => string
}
