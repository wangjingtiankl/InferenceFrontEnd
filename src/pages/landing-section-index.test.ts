// 落地页图号（01–04）的单源约束 — LANDING_SECTIONS 是节序与图号的唯一真源，
// railSections 与四处 <SectionHeader index> 都从 sectionIndex() 派生。
//
// 事故形态（2026-10-17 修）：图号此前是两处手写 —— Landing.tsx 的 railSections 与各
// section 的 index="0N" 字面量，靠注释要求「改节序两处同改」。漏改一侧不报错、不失败
// 任何既有测试，只让右缘导航轨的图号与章节头印的号对不上（2026-10-16 由 8 节增至 9 节
// 时正是靠人眼对齐的）。2026-10-18 重写落地页时同一机制复用于五块，同日第五块
// `paths` 退场为收尾块 `closing`，块数由 5 收敛到 4。
//
// 本套守住两件事：① 每个 section 组件确实从真源取号，而不是再写一份字面量；
// ② 图号连续且与数组序一致（重排数组即重编号，不会留洞）。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANDING_SECTIONS, sectionIndex } from './landing/content'

// 各 section 组件所在文件与其声明的 id —— 少一个块（或有块没声明）都在这里暴露。
// 一块一个文件：2026-10-18 起 `sections.tsx`（六段同文件）拆成单块文件。
// 收尾块 `closing.tsx` 不在此列：它不是读者的第 N 个决定，没有图号（content.ts 里
// LANDING_SECTIONS 的注释与 hero 同一条理由），因此不取号也不该取号。
const SECTION_FILES: ReadonlyArray<{ file: string; id: string }> = [
  { file: 'landing/sovereignty.tsx', id: 'sovereignty' },
  { file: 'landing/mechanism.tsx', id: 'mechanism' },
  { file: 'landing/compare.tsx', id: 'compare' },
  { file: 'landing/pricing.tsx', id: 'pricing' },
]

// 与 edge-contract.test.ts 同一读法：import.meta.dirname 已是 src/pages，
// 故路径按 src/pages 起写（'Landing.tsx' / 'landing/compare.tsx'）。
const read = (rel: string) => readFileSync(join(import.meta.dirname, rel), 'utf8')

describe('落地页图号单源', () => {
  it('图号 = 数组下标 +1，连续且不重复', () => {
    expect(LANDING_SECTIONS.length).toBe(4)
    LANDING_SECTIONS.forEach((id, i) => {
      expect(sectionIndex(id)).toBe(String(i + 1).padStart(2, '0'))
    })
    expect(new Set(LANDING_SECTIONS).size).toBe(LANDING_SECTIONS.length)
  })

  it('四个 section 各自从 sectionIndex 取号 —— 不再手写 index="0N"', () => {
    for (const { file, id } of SECTION_FILES) {
      const src = read(file)
      expect(src, `${file} 未从真源取 ${id} 的图号`).toContain(`sectionIndex('${id}')`)
    }
    // 任何一处回退成手写字面量即失败（"01"…"05"）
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
