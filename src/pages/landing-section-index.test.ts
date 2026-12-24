import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANDING_SECTIONS, sectionIndex } from './landing/content'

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
  it('图号 = 数组下标 +1，连续且不重复', () => {
    expect(LANDING_SECTIONS.length).toBe(6)
    LANDING_SECTIONS.forEach((id, i) => {
      expect(sectionIndex(id)).toBe(String(i + 1).padStart(2, '0'))
    })
    expect(new Set(LANDING_SECTIONS).size).toBe(LANDING_SECTIONS.length)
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

  it('railSections 由 LANDING_SECTIONS 派生 —— Landing.tsx 不再列九行图号', () => {
    const src = read('Landing.tsx')
    expect(src).toContain('LANDING_SECTIONS.map')
    expect(src).not.toMatch(/index: '0[1-9]'/)
  })
})
