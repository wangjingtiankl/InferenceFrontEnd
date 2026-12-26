import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import zh from '@/locales/zh.json'
import en from '@/locales/en.json'

const SOURCE_FILES = [
  '../../src/pages/docs/examples.tsx',
  '../../src/pages/dashboard/WorkflowGrid.tsx',
  '../../src/pages/api-keys/KeyListSection.tsx',
  '../../mock/seed/identity.ts',
  '../../mock/README.md',
] as const

describe('API key examples use the minted prefix', () => {
  it('the locale books contain no hyphenated key example', () => {
    for (const [locale, book] of [['zh', zh], ['en', en]] as const) {
      const source = readFileSync(join(import.meta.dirname, '../locales', `${locale}.json`), 'utf8')
      expect(source).not.toContain('sk-')
      expect(book.docs.quickstart.step1Body).toContain('sk_*')
      expect(book.docs.quickstart.step3Body).toContain('Bearer sk_*')
      expect(book.docs.concepts.authP1).toContain('Bearer sk_*')
    }
  })

  it('hard-coded console and documentation examples use the same prefix', () => {
    for (const file of SOURCE_FILES) {
      const source = readFileSync(join(import.meta.dirname, file), 'utf8')
      expect(source, file).not.toContain('sk-')
      expect(source, file).toContain('sk_')
    }
  })
})
