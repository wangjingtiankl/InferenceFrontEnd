import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PAGE_SECTIONS, sectionIndex } from './landing/content'

const SECTION_FILES: ReadonlyArray<{ file: string; id: string }> = [
  { file: 'landing/sovereignty.tsx', id: 'sovereignty' },
  { file: 'landing/mechanism.tsx', id: 'mechanism' },
  { file: 'landing/compare.tsx', id: 'compare' },
  { file: 'landing/pricing.tsx', id: 'pricing' },
  { file: 'landing/delivery.tsx', id: 'delivery' },
  { file: 'landing/faq.tsx', id: 'faq' },
]

const read = (rel: string) => readFileSync(join(import.meta.dirname, rel), 'utf8')

describe('落地页图号单源', () => {
  it('每个独立页面的分节从 01 连续编号，且每节只有一个归属页面', () => {
    const ids = Object.values(PAGE_SECTIONS).flat()
    expect(new Set(ids).size).toBe(ids.length)
    for (const group of Object.values(PAGE_SECTIONS)) {
      group.forEach((id, i) => expect(sectionIndex(id)).toBe(String(i + 1).padStart(2, '0')))
    }
  })

  it('五个 section 各自从 sectionIndex 取号 —— 不再手写 index="0N"', () => {
    for (const { file, id } of SECTION_FILES) {
      const src = read(file)
      expect(src, `${file} 未从真源取 ${id} 的图号`).toContain(`sectionIndex('${id}')`)
    }
    for (const file of new Set(SECTION_FILES.map((s) => s.file))) {
      expect(read(file)).not.toMatch(/index="0[1-9]"/)
    }
  })

})
