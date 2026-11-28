import type { Dataset } from '@/types/api'

export async function countFileRows(f: File, format: Dataset['format']): Promise<number> {
  if (format !== 'jsonl' && format !== 'csv') return 0
  const lines = (await f.text()).split('\n').filter((l) => l.trim().length > 0)
  return format === 'csv' ? Math.max(0, lines.length - 1) : lines.length
}
