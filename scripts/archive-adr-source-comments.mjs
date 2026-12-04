#!/usr/bin/env node

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse as parseYaml } from 'yaml'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ADR_DIR = path.join(ROOT, 'docs', 'adr')
const ARCHIVE_DIR = path.join(ADR_DIR, 'archive', 'source-comments')
const MANIFEST = path.join(ARCHIVE_DIR, 'manifest.json')
const CHECK = process.argv.includes('--check')
const SOURCE_HEADING = /^##[ \t]+Source comments[ \t]*$/im
const LATER_H2 = /^##[ \t]+/m

function parseFrontmatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text)
  if (!match) throw new Error('ADR has no frontmatter')
  let value = {}
  try {
    value = parseYaml(match[1])
  } catch (error) {
    throw new Error(`invalid ADR frontmatter: ${error.message}`)
  }
  return { block: match[0], value: value && typeof value === 'object' ? value : {}, body: text.slice(match[0].length) }
}

export function splitSourceAppendix(text) {
  const { block, value, body } = parseFrontmatter(text)
  const heading = SOURCE_HEADING.exec(body)
  if (!heading) return null
  const after = body.slice(heading.index + heading[0].length)
  if (LATER_H2.test(after)) throw new Error('Source comments appendix must be the final H2 section')
  return {
    frontmatter: block,
    metadata: value,
    body,
    decisionBody: body.slice(0, heading.index).trim(),
    appendix: body.slice(heading.index).trim(),
  }
}

export function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex')
}

export function archiveText(file, original, parts) {
  const sourceDate = parts.metadata.date ? `source-date: ${parts.metadata.date}` : ''
  const sourceStatus = parts.metadata.status ? `source-status: ${parts.metadata.status}` : ''
  const header = [
    '---',
    'doc-type: archive',
    'status: point-in-time',
    `archived-from: docs/adr/${file}`,
    sourceStatus,
    sourceDate,
    `source-body-sha256: ${sha256(parts.body)}`,
    '---',
  ].filter(Boolean).join('\n')
  return `${header}\n${parts.body}`
}

export function activeText(file, parts) {
  return `${parts.frontmatter.trimEnd()}\n\n${parts.decisionBody}\n\nSee [archived source comments](archive/source-comments/${file}).\n`
}

function adrFiles() {
  return fs
    .readdirSync(ADR_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^\d{4}-.*\.md$/.test(entry.name))
    .map((entry) => entry.name)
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
  const entries = []
  for (const file of adrFiles()) {
    const activePath = path.join(ADR_DIR, file)
    const original = fs.readFileSync(activePath, 'utf8')
    const parts = splitSourceAppendix(original)
    if (!parts) continue
    const archivePath = path.join(ARCHIVE_DIR, file)
    const expected = archiveText(file, original, parts)
    if (fs.existsSync(archivePath)) {
      const current = fs.readFileSync(archivePath, 'utf8')
      if (current !== expected) throw new Error(`archive already exists with different content: ${path.relative(ROOT, archivePath)}`)
    } else {
      fs.mkdirSync(ARCHIVE_DIR, { recursive: true })
      fs.writeFileSync(archivePath, expected)
    }
    fs.writeFileSync(activePath, activeText(file, parts))
    entries.push({ adr: file, archive: `archive/source-comments/${file}`, sourceBodySha256: sha256(parts.body) })
  }
  writeManifest(entries)
  console.log(`Archived source comments for ${entries.length} ADRs`)
}

function check() {
  const problems = []
  for (const file of adrFiles()) {
    const text = fs.readFileSync(path.join(ADR_DIR, file), 'utf8')
    if (SOURCE_HEADING.test(text)) problems.push(`active ADR still has Source comments: ${file}`)
  }
  const manifest = readManifest()
  for (const entry of manifest.entries) {
    const archivePath = path.join(ADR_DIR, entry.archive)
    if (!fs.existsSync(archivePath)) {
      problems.push(`missing archive: ${entry.archive}`)
      continue
    }
    const archived = fs.readFileSync(archivePath, 'utf8')
    const parts = parseFrontmatter(archived)
    if (sha256(parts.body) !== entry.sourceBodySha256) problems.push(`archive hash mismatch: ${entry.archive}`)
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem)
    process.exitCode = 1
  } else {
    console.log(`ADR source-comment archives in sync (${manifest.entries.length} entries)`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (CHECK) check()
  else apply()
}
