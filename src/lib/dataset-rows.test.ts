import { describe, it, expect } from 'vitest'
import { countFileRows } from './dataset-rows'

// Regression guard for the dogfood finding: a dataset created with no data
// must not claim rows it doesn't have (the form used to hardcode 100).
describe('countFileRows', () => {
  it('counts non-empty jsonl lines', async () => {
    const f = new File(['{"a":1}\n{"a":2}\n\n{"a":3}\n'], 'd.jsonl')
    expect(await countFileRows(f, 'jsonl')).toBe(3)
  })

  it('counts csv rows minus the header', async () => {
    const f = new File(['input,output\nq1,a1\nq2,a2\n'], 'd.csv')
    expect(await countFileRows(f, 'csv')).toBe(2)
  })

  it('returns 0 for an empty file', async () => {
    expect(await countFileRows(new File([''], 'd.jsonl'), 'jsonl')).toBe(0)
    expect(await countFileRows(new File(['input,output\n'], 'd.csv'), 'csv')).toBe(0)
  })

  it('returns 0 for formats that cannot be counted client-side', async () => {
    const f = new File(['PAR1....'], 'd.parquet')
    expect(await countFileRows(f, 'parquet')).toBe(0)
    expect(await countFileRows(f, 'hf_dataset')).toBe(0)
  })
})
