#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MAP_PATH = path.join(ROOT, 'docs', 'adr', 'consolidation-map.json')
const CHECK = process.argv.includes('--check')
const SKIP_FILES = new Set([
  'src/types/openapi.d.ts',
  'src/lib/gpuBands.generated.ts',
  'src/lib/publicRateCard.generated.ts',
])
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.tmp', 'coverage', 'archive'])

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), files)
    } else if (entry.isFile()) files.push(path.join(dir, entry.name))
  }
  return files
}

function targets() {
  const rootDocs = ['AGENTS.md', 'README.md', 'PRODUCT.md', 'DESIGN.md', 'GLOSSARY.md', 'frontend-contract.md', 'mock/README.md', 'demo/README.md']
  const docs = walk(path.join(ROOT, 'docs')).filter((file) => {
    const rel = path.relative(ROOT, file).replaceAll('\\', '/')
    return rel.endsWith('.md') && !rel.startsWith('docs/adr/') && !rel.startsWith('docs/archive/')
  })
  const source = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'mock'))].filter((file) => {
    const rel = path.relative(ROOT, file).replaceAll('\\', '/')
    return /\.(?:ts|tsx)$/.test(rel) && !SKIP_FILES.has(rel)
  })
  return [
    ...rootDocs.map((file) => path.resolve(ROOT, file)),
    ...docs,
    ...source,
  ].filter((file) => fs.existsSync(file))
}

function mapper() {
  const map = JSON.parse(fs.readFileSync(MAP_PATH, 'utf8'))
  const byNumber = new Map(map.entries.map((entry) => [entry.source, entry.consolidated]))
  const byFile = new Map(map.entries.map((entry) => [entry.sourceFile, entry.consolidatedFile]))
  return { byNumber, byFile }
}

export function rewriteText(text, { byNumber, byFile }) {
  let next = text.replace(/ADR-(\d{4})/g, (match, number) => (byNumber.has(number) ? `ADR-${byNumber.get(number)}` : match))
  next = next.replace(/docs\/adr\/(\d{4})-([^\s`)\]:]+)/g, (match, number) => {
    const entry = [...byFile.entries()].find(([sourceFile]) => sourceFile.startsWith(`${number}-`))
    return entry ? `docs/adr/${entry[1]}` : match
  })
  for (const [sourceFile, consolidatedFile] of byFile) next = next.replaceAll(sourceFile, consolidatedFile)
  return next
}

function apply() {
  const map = mapper()
  let changed = 0
  for (const file of targets()) {
    const text = fs.readFileSync(file, 'utf8')
    const next = rewriteText(text, map)
    if (next !== text) {
      fs.writeFileSync(file, next)
      changed += 1
    }
  }
  console.log(`Rewrote ADR references in ${changed} files`)
}

function check() {
  const map = mapper()
  const stale = []
  for (const file of targets()) {
    const text = fs.readFileSync(file, 'utf8')
    if (rewriteText(text, map) !== text) stale.push(path.relative(ROOT, file).replaceAll('\\', '/'))
  }
  if (stale.length > 0) {
    for (const file of stale) console.error(`stale ADR reference: ${file}`)
    process.exitCode = 1
  } else {
    console.log('Active ADR references are consolidated')
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (CHECK) check()
  else apply()
}
