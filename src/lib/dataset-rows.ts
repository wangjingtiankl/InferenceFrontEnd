import type { Dataset } from '@/types/api'

/** Rows actually present in an uploaded text file (jsonl = non-empty lines;
 *  csv = non-empty lines minus the header row). Binary/remote formats can't
 *  be counted client-side → 0 (honest "unknown" — eval rejects 0-row
 *  datasets instead of running against a phantom count). */
export async function countFileRows(f: File, format: Dataset['format']): Promise<number> {
  if (format !== 'jsonl' && format !== 'csv') return 0
  const lines = (await f.text()).split('\n').filter((l) => l.trim().length > 0)
  return format === 'csv' ? Math.max(0, lines.length - 1) : lines.length
}
