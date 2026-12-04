#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ADR_DIR = path.join(ROOT, 'docs', 'adr')
const OUTPUT = path.join(ADR_DIR, 'index.json')
const CHECK = process.argv.includes('--check')

function frontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (!match) return {}
  try {
    const value = parseYaml(match[1])
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

function titleOf(text, fallback) {
  const match = /^#\s+(.+)$/m.exec(text)
  return match?.[1]?.trim() || fallback
}

const entries = fs
  .readdirSync(ADR_DIR, { withFileTypes: true })
  .filter((entry) => entry.isFile() && /^\d{4}-.*\.md$/.test(entry.name))
  .map((entry) => {
    const text = fs.readFileSync(path.join(ADR_DIR, entry.name), 'utf8')
    const fm = frontmatter(text)
    return {
      number: entry.name.slice(0, 4),
      title: titleOf(text, entry.name),
      status: typeof fm.status === 'string' ? fm.status : 'unknown',
      file: entry.name,
    }
  })
  .sort((a, b) => a.number.localeCompare(b.number) || a.file.localeCompare(b.file))

const output = `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`

if (CHECK) {
  const current = fs.existsSync(OUTPUT) ? fs.readFileSync(OUTPUT, 'utf8') : ''
  if (current !== output) {
    console.error('ADR index drift: run pnpm gen:adr-index')
    process.exitCode = 1
  } else {
    console.log(`ADR index in sync (${entries.length} entries)`)
  }
} else {
  fs.writeFileSync(OUTPUT, output)
  console.log(`ADR index written (${entries.length} entries)`)
}
