#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parse as parseYaml } from 'yaml'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.tmp', 'coverage'])
const ROOT_DOCS = ['AGENTS.md', 'README.md', 'frontend-contract.md']
const EXTRA_DOCS = [path.join(ROOT, 'docs', 'deploy.md'), path.join(ROOT, 'mock', 'README.md'), path.join(ROOT, 'demo', 'README.md')]
const AGENTS_DIR = path.join(ROOT, 'docs', 'agents')
const ADR_DIR = path.join(ROOT, 'docs', 'adr')
const DOC_TYPES = new Set(['guide', 'runbook', 'product', 'design', 'contract', 'reference-index', 'decision-record', 'change-spec', 'archive'])

const PATHLIKE = /`([A-Za-z0-9@._/-]+\.(?:md|markdown|yaml|yml|json|mjs|cjs|ts|tsx|css))(?::[A-Za-z0-9_-]+)?`/g
const MD_LINK = /\[[^\]]*\]\(([^)\s]+)\)/g
const STRIKE = /~~/g

const out = []
let errors = 0
let warnings = 0

const report = (level, file, msg) => {
  if (level === 'err') errors += 1
  if (level === 'warn') warnings += 1
  out.push(`[${level.padEnd(4)}] ${path.relative(ROOT, file) || '.'}: ${msg}`)
}

function buildFileIndex() {
  const index = new Map()
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) walk(path.join(dir, ent.name))
      } else if (/\.(md|markdown|yaml|yml|json|mjs|cjs|ts|tsx|css)$/.test(ent.name)) {
        const abs = path.join(dir, ent.name)
        const list = index.get(ent.name) || []
        list.push(abs)
        index.set(ent.name, list)
      }
    }
  }
  walk(ROOT)
  return index
}

const FILE_INDEX = buildFileIndex()

function walkMarkdown(dir, files = []) {
  if (!fs.existsSync(dir)) return files
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, ent.name)
    if (ent.isDirectory()) walkMarkdown(absolute, files)
    else if (ent.isFile() && ent.name.endsWith('.md')) files.push(absolute)
  }
  return files
}

export function listMarkdown() {
  const files = ROOT_DOCS.map((file) => path.join(ROOT, file)).filter((file) => fs.existsSync(file))
  const docsDir = path.join(ROOT, 'docs')
  if (fs.existsSync(docsDir)) {
    for (const ent of fs.readdirSync(docsDir, { withFileTypes: true })) {
      if (ent.isFile() && ent.name.endsWith('.md')) files.push(path.join(docsDir, ent.name))
    }
  }
  files.push(...walkMarkdown(AGENTS_DIR))
  files.push(...EXTRA_DOCS.filter((file) => fs.existsSync(file)))
  if (fs.existsSync(ADR_DIR)) {
    for (const ent of fs.readdirSync(ADR_DIR, { withFileTypes: true })) {
      if (ent.isFile() && ent.name.endsWith('.md')) files.push(path.join(ADR_DIR, ent.name))
    }
  }
  return [...new Set(files.map((file) => path.resolve(file)))].sort()
}

export function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (!m) return {}
  try {
    const fm = parseYaml(m[1])
    return fm && typeof fm === 'object' ? fm : {}
  } catch {
    return {}
  }
}

export function relativeDocPath(file) {
  return path.relative(ROOT, file).replaceAll('\\', '/')
}

export function isAdrFile(file) {
  return /^docs\/adr\/\d{4}-.*\.md$/.test(relativeDocPath(file))
}

export function normalizeWatchPaths(value) {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean)
  if (typeof value === 'string') return value.split(',').map((item) => item.trim()).filter(Boolean)
  return []
}

export function measureText(text) {
  const normalized = text.replaceAll('\r\n', '\n')
  const body = normalized.trimEnd()
  return { lines: body ? body.split('\n').length : 0, bytes: Buffer.byteLength(normalized, 'utf8') }
}

export function schemaViolations(file, _text, fm) {
  if (isAdrFile(file)) return []
  const rel = relativeDocPath(file)
  const violations = []
  if (!fm['doc-type']) violations.push('missing doc-type; add guide, runbook, product, design, contract, or reference-index.')
  else if (!DOC_TYPES.has(fm['doc-type'])) violations.push(`invalid doc-type "${fm['doc-type']}"; use one of ${[...DOC_TYPES].join(', ')}.`)
  if (!fm.status) violations.push('missing status; add status: living for current documents.')
  if (!fm.owner) violations.push('missing owner; name the code path or team responsible for this doc.')
  if (rel.startsWith('docs/agents/') && !fm.trigger) violations.push('missing trigger; state which task should read this scoped guide.')
  if (String(fm.status).includes('point-in-time') || fm['doc-type'] === 'change-spec' || fm['doc-type'] === 'archive') {
    violations.push('active documentation is point-in-time; remove it and rely on git history.')
  }
  if (rel === 'docs/key-files.md' && fm['doc-type'] === 'reference-index') {
    violations.push('reference-index documents must be generated or removed; do not hand-maintain a code mirror.')
  }
  return violations
}

export function budgetLimits(file) {
  const rel = relativeDocPath(file)
  if (rel === 'AGENTS.md') return { lines: 80, bytes: 4096 }
  if (rel.startsWith('docs/agents/')) return { lines: 120, bytes: 8192 }
  if (rel === 'frontend-contract.md') return { lines: Infinity, bytes: 12288 }
  if (rel === 'docs/deploy.md' || rel === 'mock/README.md' || rel === 'demo/README.md') return { lines: Infinity, bytes: 16384 }
  if (rel === 'docs/adr/README.md') return { lines: Infinity, bytes: 16384 }
  if (isAdrFile(file)) return { lines: 120, bytes: 8192 }
  return { lines: 500, bytes: 16384 }
}

export function budgetViolations(file, text) {
  const limits = budgetLimits(file)
  if (!limits) return []
  const measured = measureText(text)
  const violations = []
  if (measured.lines > limits.lines) violations.push(`has ${measured.lines} lines (max ${limits.lines}); split, remove derivable detail, or rely on git history.`)
  if (measured.bytes > limits.bytes) violations.push(`has ${measured.bytes} UTF-8 bytes (max ${limits.bytes}); compress or point to code/tests.`)
  return violations
}

export function adrViolations(file, text, fm) {
  if (!isAdrFile(file)) return []
  const violations = []
  if (!['accepted', 'superseded', 'deprecated'].includes(fm.status)) violations.push('invalid ADR status; use accepted, superseded, or deprecated.')
  for (const heading of ['Context', 'Decision', 'Consequences']) {
    if (!new RegExp(`^##\\s+${heading}\\s*$`, 'm').test(text)) violations.push(`missing ## ${heading}; an ADR must record the decision, not just implementation notes.`)
  }
  if (text.includes('## Source comments')) violations.push('Source comments appendix is not allowed in active ADRs.')
  if (fm.status === 'superseded' && !fm['superseded-by']) violations.push('superseded ADR must name its replacement in superseded-by.')
  return violations
}

export function agentIndexViolations(agentsText, scopedFiles) {
  return scopedFiles
    .map((file) => relativeDocPath(file))
    .filter((rel) => !agentsText.includes(rel))
    .map((rel) => ({ file: path.join(ROOT, 'AGENTS.md'), message: `scoped guide is not indexed: ${rel}. Add it to the Scoped priors section with a trigger.` }))
}

export function adrIndexViolations(index, adrFiles) {
  const violations = []
  const numbers = new Map()
  const entries = Array.isArray(index?.entries) ? index.entries : []
  const indexedFiles = new Set()
  const indexedNumbers = new Set()

  for (const file of adrFiles) {
    const rel = relativeDocPath(file)
    const number = path.basename(file).slice(0, 4)
    if (numbers.has(number)) violations.push({ file, message: `duplicate ADR number ${number}: ${numbers.get(number)} and ${rel}.` })
    else numbers.set(number, rel)
  }

  for (const entry of entries) {
    const target = typeof entry?.file === 'string' ? entry.file : ''
    const number = typeof entry?.number === 'string' ? entry.number : target.slice(0, 4)
    if (!/^\d{4}-.*\.md$/.test(target)) {
      violations.push({ file: path.join(ADR_DIR, 'index.json'), message: `invalid ADR index entry: ${JSON.stringify(entry)}.` })
      continue
    }
    if (indexedFiles.has(target)) violations.push({ file: path.join(ADR_DIR, 'index.json'), message: `duplicate ADR index file: ${target}.` })
    if (indexedNumbers.has(number)) violations.push({ file: path.join(ADR_DIR, 'index.json'), message: `duplicate ADR index number ${number}.` })
    indexedFiles.add(target)
    indexedNumbers.add(number)
    if (!adrFiles.some((file) => path.basename(file) === target)) {
      violations.push({ file: path.join(ADR_DIR, 'index.json'), message: `ADR index points to a missing active file: ${target}.` })
    }
  }

  for (const file of adrFiles) {
    if (!indexedFiles.has(path.basename(file))) {
      violations.push({ file, message: 'active ADR is missing from docs/adr/index.json; run pnpm gen:adr-index.' })
    }
  }
  return violations
}

export function watchPathExistenceViolations(fm, exists = (rel) => fs.existsSync(path.resolve(ROOT, rel))) {
  const violations = []
  for (const entry of normalizeWatchPaths(fm['watch-paths'])) {
    if (/[*?]/.test(entry)) continue
    if (!exists(entry)) violations.push(`watch-path target not found: ${entry}`)
  }
  return violations
}

function resolveToken(token, file) {
  const rel = token.replace(/^\.\//, '')
  const direct = rel.startsWith('../')
    ? [path.resolve(path.dirname(file), rel)]
    : [path.resolve(ROOT, rel), path.resolve(path.dirname(file), rel)]
  for (const c of direct) if (fs.existsSync(c)) return { ok: true }

  const matches = (FILE_INDEX.get(path.basename(rel)) || []).filter((p) => p.replaceAll('\\', '/').endsWith(rel))
  if (matches.length === 1) return { ok: true }
  if (matches.length > 1) return { ok: false, reason: `ambiguous (${matches.length} candidates)` }
  return { ok: false, reason: 'not found' }
}

function checkPaths(file, text, fm) {
  const backendScoped = fm['paths-scope'] === 'backend'
  const retired = new Set(
    String(fm['paths-retired'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )
  for (const m of text.matchAll(MD_LINK)) {
    const target = m[1]
    if (/^(https?:|mailto:|#)/.test(target) || /^[A-Za-z]:/.test(target)) continue
    const clean = target.split('#')[0]
    if (!clean) continue
    if (!resolveToken(clean, file).ok) report('err', file, `markdown link target not found: ${target}`)
  }
  for (const violation of watchPathExistenceViolations(fm)) report('err', file, violation)
  if (isAdrFile(file)) return
  for (const m of text.matchAll(PATHLIKE)) {
    const token = m[1]
    const res = resolveToken(token, file)
    if (res.ok) continue
    if (backendScoped) report('info', file, `backend-repo path (paths-scope: backend): ${token}`)
    else if (token.startsWith('docs/')) report('info', file, `backend-repo path (not expected locally): ${token}`)
    else if (retired.has(path.basename(token))) report('info', file, `declared retired path (paths-retired): ${token}`)
    else report('warn', file, `repo path ${res.reason}: ${token}`)
  }
}

function checkTruth(file, text, fm) {
  if (fm['status']) return
  const hits = (text.match(STRIKE) || []).length
  if (hits) report('err', file, `${hits} strike-markup delimiter(s) (~~) — truth surfaces state only what is true today; rewrite, keep history in git/ADRs`)
}

export function main() {
  const files = listMarkdown()
  const entries = files.map((file) => {
    const text = fs.readFileSync(file, 'utf8')
    return { file, text, fm: frontmatter(text) }
  })

  for (const { file, text, fm } of entries) {
    checkPaths(file, text, fm)
    checkTruth(file, text, fm)
    for (const violation of schemaViolations(file, text, fm)) report('err', file, violation)
    for (const violation of budgetViolations(file, text)) report('err', file, violation)
    for (const violation of adrViolations(file, text, fm)) report('err', file, violation)
  }

  const agentsFile = path.join(ROOT, 'AGENTS.md')
  const scopedFiles = entries.map((entry) => entry.file).filter((file) => relativeDocPath(file).startsWith('docs/agents/'))
  if (fs.existsSync(agentsFile)) {
    const agentsText = fs.readFileSync(agentsFile, 'utf8')
    for (const violation of agentIndexViolations(agentsText, scopedFiles)) report('err', violation.file, violation.message)
  }

  const adrFiles = entries.map((entry) => entry.file).filter(isAdrFile)
  const adrIndexPath = path.join(ADR_DIR, 'index.json')
  if (fs.existsSync(adrIndexPath)) {
    try {
      const index = JSON.parse(fs.readFileSync(adrIndexPath, 'utf8'))
      for (const violation of adrIndexViolations(index, adrFiles)) report('err', violation.file, violation.message)
    } catch (error) {
      report('err', adrIndexPath, `cannot parse generated ADR index: ${error.message}`)
    }
  } else {
    report('err', adrIndexPath, 'missing generated ADR index; run pnpm gen:adr-index.')
  }

  const nonAdrBytes = entries.filter((entry) => !isAdrFile(entry.file)).reduce((sum, entry) => sum + Buffer.byteLength(entry.text), 0)
  if (nonAdrBytes > 153600) report('err', ROOT, `active non-ADR documentation is ${nonAdrBytes} bytes (max 153600).`)
  const agentsBytes = entries.filter((entry) => relativeDocPath(entry.file).startsWith('docs/agents/')).reduce((sum, entry) => sum + Buffer.byteLength(entry.text), 0)
  if (agentsBytes > 12288) report('err', AGENTS_DIR, `docs/agents total is ${agentsBytes} bytes (max 12288).`)

  for (const line of out) console.log(line)
  console.log(`\ncheck-docs: ${errors} error(s), ${warnings} warning(s)`)
  if (errors > 0) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main()
