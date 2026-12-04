#!/usr/bin/env node

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse as parseYaml } from 'yaml'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ADR_DIR = path.join(ROOT, 'docs', 'adr')
const ARCHIVE_DIR = path.join(ADR_DIR, 'archive', 'pre-consolidation')
const MANIFEST = path.join(ARCHIVE_DIR, 'manifest.json')
const SOURCE_MAX = 549
const CHECK = process.argv.includes('--check')

function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (!match) throw new Error('ADR has no frontmatter')
  let value = {}
  try {
    value = parseYaml(match[1])
  } catch (error) {
    throw new Error(`invalid ADR frontmatter: ${error.message}`)
  }
  return { value: value && typeof value === 'object' ? value : {}, body: text.slice(match[0].length) }
}

export function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex')
}

export function archiveText(file, text) {
  const { value, body } = parseFrontmatter(text)
  const sourceDate = value.date ? `source-date: ${value.date}` : ''
  const sourceStatus = value.status ? `source-status: ${value.status}` : ''
  const header = [
    '---',
    'doc-type: archive',
    'status: point-in-time',
    `archived-from: docs/adr/${file}`,
    sourceStatus,
    sourceDate,
    `source-body-sha256: ${sha256(body)}`,
    '---',
  ].filter(Boolean).join('\n')
  return `${header}\n${body}`
}

function adrFiles() {
  return fs
    .readdirSync(ADR_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^\d{4}-.*\.md$/.test(entry.name))
    .map((entry) => entry.name)
    .filter((file) => Number(file.slice(0, 4)) <= SOURCE_MAX)
    .sort()
}

function readManifest() {
  if (!fs.existsSync(MANIFEST)) return { schemaVersion: 1, entries: [] }
  return JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
}

function writeManifest(entries) {
  fs.mkdirSync(ARCHIVE_DIR, { recursive: true })
  fs.writeFileSync(MANIFEST, `${JSON.stringify({ schemaVersion: 1, entries }, null, 2)}\n`)
}

function apply() {
  const existing = new Map(readManifest().entries.map((entry) => [entry.adr, entry]))
  for (const file of adrFiles()) {
    const source = fs.readFileSync(path.join(ADR_DIR, file), 'utf8')
    const expected = archiveText(file, source)
    const archivePath = path.join(ARCHIVE_DIR, file)
    if (fs.existsSync(archivePath)) {
      const current = fs.readFileSync(archivePath, 'utf8')
      if (current !== expected) throw new Error(`archive already exists with different content: ${path.relative(ROOT, archivePath)}`)
    } else {
      fs.mkdirSync(ARCHIVE_DIR, { recursive: true })
      fs.writeFileSync(archivePath, expected)
    }
    const { body } = parseFrontmatter(source)
    existing.set(file, { adr: file, archive: `archive/pre-consolidation/${file}`, sourceBodySha256: sha256(body) })
  }
  const entries = [...existing.values()].sort((a, b) => a.adr.localeCompare(b.adr))
  writeManifest(entries)
  console.log(`Pre-consolidation ADR archives ready (${entries.length} entries)`)
}

function check() {
  const problems = []
  const manifest = readManifest()
  if (manifest.entries.length !== SOURCE_MAX) problems.push(`expected ${SOURCE_MAX} manifest entries, found ${manifest.entries.length}`)
  for (const entry of manifest.entries) {
    const archivePath = path.join(ADR_DIR, entry.archive)
    if (!fs.existsSync(archivePath)) {
      problems.push(`missing archive: ${entry.archive}`)
      continue
    }
    const { body } = parseFrontmatter(fs.readFileSync(archivePath, 'utf8'))
    if (sha256(body) !== entry.sourceBodySha256) problems.push(`archive hash mismatch: ${entry.archive}`)
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem)
    process.exitCode = 1
  } else {
    console.log(`Pre-consolidation ADR archives in sync (${manifest.entries.length} entries)`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (CHECK) check()
  else apply()
}
