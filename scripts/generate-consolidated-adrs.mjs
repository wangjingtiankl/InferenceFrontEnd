#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ADR_CONSOLIDATION_GROUPS } from './adr-consolidation-groups.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ADR_DIR = path.join(ROOT, 'docs', 'adr')
const SOURCE_ARCHIVE_DIR = path.join(ADR_DIR, 'archive', 'pre-consolidation')
const SOURCE_MANIFEST = path.join(SOURCE_ARCHIVE_DIR, 'manifest.json')
const MAP_PATH = path.join(ADR_DIR, 'consolidation-map.json')
const FIRST_CONSOLIDATED = 550
const CHECK = process.argv.includes('--check')

function stripFrontmatter(text) {
  const match = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text)
  return match ? text.slice(match[0].length) : text
}

function collapse(text) {
  return text.replace(/\s+/g, ' ').trim()
}

export function titleOf(body, fallback) {
  const match = /^#\s+(.+)$/m.exec(body)
  return collapse(match?.[1] || fallback).replace(/^(?:Frontend\s+)?ADR-\d{4}:\s*/i, '')
}

export function sectionOf(body, name) {
  const start = new RegExp(`^##[ \\t]+${name}[ \\t]*$`, 'im').exec(body)
  if (!start) return ''
  const rest = body.slice(start.index + start[0].length)
  const next = /^##[ \t]+/m.exec(rest)
  return collapse(next ? rest.slice(0, next.index) : rest)
}

export function slugify(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function sourceFiles() {
  const manifest = JSON.parse(fs.readFileSync(SOURCE_MANIFEST, 'utf8'))
  if (manifest.entries.length !== 549) throw new Error(`expected 549 pre-consolidation archives, found ${manifest.entries.length}`)
  return new Map(manifest.entries.map((entry) => [entry.adr, entry]))
}

function readSource(file, manifest) {
  const entry = manifest.get(file)
  if (!entry) throw new Error(`missing pre-consolidation manifest entry: ${file}`)
  const archivePath = path.join(ADR_DIR, entry.archive)
  if (!fs.existsSync(archivePath)) throw new Error(`missing pre-consolidation archive: ${entry.archive}`)
  const body = stripFrontmatter(fs.readFileSync(archivePath, 'utf8'))
  return {
    number: file.slice(0, 4),
    file,
    archive: entry.archive,
    title: titleOf(body, file),
    decision: sectionOf(body, 'Decision'),
    consequences: sectionOf(body, 'Consequences'),
  }
}

export function renderConsolidated(group, index, sources) {
  const [start, end, title] = group
  const number = String(FIRST_CONSOLIDATED + index).padStart(4, '0')
  const file = `${number}-${slugify(title)}.md`
  const consolidates = sources.map((source) => source.number)
  const decisionLines = sources.map(
    (source) => `- **ADR-${source.number} — ${source.title}.** ${source.decision || 'See the archived original for the recorded decision.'}`,
  )
  const consequenceLines = sources.map(
    (source) => `- **ADR-${source.number}:** ${source.consequences || 'See the archived original for the recorded consequences.'}`,
  )
  const sourceLines = sources.map((source) => `- [ADR-${source.number} — ${source.title}](${source.archive})`)
  const text = [
    '---',
    'status: accepted',
    'date: 2026-12-04',
    'consolidates:',
    ...consolidates.map((value) => `  - "${value}"`),
    '---',
    '',
    `# Frontend ADR-${number}: ${title}`,
    '',
    '## Context',
    '',
    `This domain record consolidates ADR-${String(start).padStart(4, '0')} through ADR-${String(end).padStart(4, '0')}. The originals were extracted from source comments on 2026-11-28; their full bodies remain in the pre-consolidation archive, and source-comment appendices remain in the separate source-comment archive.`,
    '',
    '## Decision',
    '',
    ...decisionLines,
    '',
    '## Consequences',
    '',
    ...consequenceLines,
    '',
    '## Sources',
    '',
    ...sourceLines,
    '',
  ].join('\n')
  return { number, file, title, sources, text }
}

function buildEntries() {
  const manifest = sourceFiles()
  return ADR_CONSOLIDATION_GROUPS.map((group, index) => {
    const [start, end] = group
    const sources = Array.from({ length: end - start + 1 }, (_, offset) => {
      const number = String(start + offset).padStart(4, '0')
      const file = [...manifest.keys()].find((candidate) => candidate.startsWith(`${number}-`))
      if (!file) throw new Error(`missing source ADR ${number}`)
      return readSource(file, manifest)
    })
    return renderConsolidated(group, index, sources)
  })
}

function mapText(entries) {
  const map = {
    schemaVersion: 1,
    sourceCount: 549,
    activeCount: entries.length,
    entries: entries.flatMap((entry) =>
      entry.sources.map((source) => ({
        source: source.number,
        sourceFile: source.file,
        sourceArchive: source.archive,
        consolidated: entry.number,
        consolidatedFile: entry.file,
      })),
    ),
  }
  return `${JSON.stringify(map, null, 2)}\n`
}

export function managedByConsolidation(file) {
  return /^\d{4}-.*\.md$/.test(file) && Number(file.slice(0, 4)) < FIRST_CONSOLIDATED + ADR_CONSOLIDATION_GROUPS.length
}

function consolidationFiles() {
  return fs
    .readdirSync(ADR_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && managedByConsolidation(entry.name))
    .map((entry) => entry.name)
    .sort()
}

function apply() {
  const entries = buildEntries()
  for (const entry of entries) fs.writeFileSync(path.join(ADR_DIR, entry.file), entry.text)
  fs.writeFileSync(MAP_PATH, mapText(entries))
  const keep = new Set(entries.map((entry) => entry.file))
  let removed = 0
  for (const file of consolidationFiles()) {
    if (keep.has(file)) continue
    fs.unlinkSync(path.join(ADR_DIR, file))
    removed += 1
  }
  console.log(`Generated ${entries.length} consolidated ADRs and removed ${removed} superseded active records`)
}

function check() {
  const problems = []
  const entries = buildEntries()
  const expectedFiles = entries.map((entry) => entry.file).sort()
  const actualFiles = consolidationFiles()
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    problems.push(`consolidated ADR file set differs: expected ${expectedFiles.length}, found ${actualFiles.length}`)
  }
  for (const entry of entries) {
    const filePath = path.join(ADR_DIR, entry.file)
    if (!fs.existsSync(filePath)) problems.push(`missing consolidated ADR: ${entry.file}`)
    else if (fs.readFileSync(filePath, 'utf8') !== entry.text) problems.push(`consolidated ADR drift: ${entry.file}`)
  }
  const expectedMap = mapText(entries)
  const actualMap = fs.existsSync(MAP_PATH) ? fs.readFileSync(MAP_PATH, 'utf8') : ''
  if (actualMap !== expectedMap) problems.push('consolidation map drift; run pnpm gen:consolidated-adrs')
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem)
    process.exitCode = 1
  } else {
    console.log(`Consolidated ADRs in sync (${entries.length} active records)`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (CHECK) check()
  else apply()
}
