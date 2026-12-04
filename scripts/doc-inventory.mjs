#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = path.join(ROOT, '.tmp')
const JSON_PATH = path.join(OUT_DIR, 'doc-inventory.json')
const MD_PATH = path.join(OUT_DIR, 'doc-disposition.md')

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

function disposition(file) {
  if (file === 'AGENTS.md' || file === 'README.md') return ['keep-active', 'Canonical entry or short human entry']
  if (file.startsWith('.agent/') || file.startsWith('.claude/')) return ['context-surface', 'Owned by the agent-context guard']
  if (file.startsWith('.impeccable/')) return ['tool-specific-review', 'Tracked tool sidecar; not product documentation']
  if (file.startsWith('docs/adr/')) return ['adr-triage', 'Classify as decision, duplicate, test candidate, or archive']
  if (file.startsWith('docs/archive/') || file.startsWith('docs/adr/archive/')) return ['archived', 'Already outside the active documentation surface']
  if (file.startsWith('docs/agents/')) return ['keep-rewrite', 'Keep non-derivable context; point code facts to tests']
  if (file === 'docs/key-files.md') return ['delete-or-generate', 'Code-derived reference index']
  if (file === 'docs/landing-rewrite-brief.md' || file.startsWith('docs/research/')) return ['archive', 'Point-in-time brief or research']
  if (file === 'docs/landing-copy.md' || file === 'docs/landing-calculator.md') return ['split-current-history', 'Separate current policy from revision history']
  if (file === 'frontend-contract.md') return ['compress', 'Keep only semantics OpenAPI cannot express']
  if (file === 'PRODUCT.md') return ['rewrite-product', 'Keep product why; remove code mechanics and stale counts']
  if (file === 'DESIGN.md') return ['split-generated-rationale', 'Keep rationale; token mirror stays machine-checked']
  if (file === 'GLOSSARY.md') return ['keep-watch', 'Stable terminology; add watched product paths']
  if (file === 'docs/deploy.md' || file === 'mock/README.md' || file === 'demo/README.md') return ['keep-runbook-watch', 'Operational guide; add watch-paths and compress seed details']
  return ['review', 'Needs manual classification']
}

function markdownTargets(text) {
  return [...text.matchAll(/\]\(([^)\s]+)\)/g)]
    .map((match) => match[1])
    .filter((target) => !/^(?:https?:|mailto:|#|[A-Za-z]:)/.test(target))
    .map((target) => target.split('#')[0])
    .filter(Boolean)
}

function resolveTarget(fromFile, target) {
  const clean = target.replace(/^\.\//, '')
  const base = path.dirname(path.join(ROOT, fromFile))
  const absolute = clean.startsWith('/') ? path.resolve(ROOT, clean.slice(1)) : path.resolve(base, clean)
  return path.relative(ROOT, absolute).replaceAll('\\', '/')
}

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', '*.md'], { cwd: ROOT, encoding: 'utf8' })
  .split(/\r?\n/)
  .filter((file) => file && fs.existsSync(path.join(ROOT, file)))
  .sort()

const contents = new Map(files.map((file) => [file, fs.readFileSync(path.join(ROOT, file), 'utf8')]))
const referrers = new Map(files.map((file) => [file, []]))

for (const [fromFile, text] of contents) {
  for (const target of markdownTargets(text)) {
    const resolved = resolveTarget(fromFile, target)
    if (referrers.has(resolved) && resolved !== fromFile && !referrers.get(resolved).includes(fromFile)) {
      referrers.get(resolved).push(fromFile)
    }
  }
}

const inventory = files.map((file) => {
  const text = contents.get(file)
  const fm = frontmatter(text)
  const [action, reason] = disposition(file)
  const adr = /^docs\/adr\/(\d{4})-.*\.md$/.exec(file)
  return {
    file,
    bytes: Buffer.byteLength(text),
    lines: text.trimEnd().split(/\r?\n/).length,
    docType: fm['doc-type'] ?? null,
    status: fm.status ?? null,
    agentAudience: fm['agent-audience'] ?? null,
    verifiedAgainst: fm['verified-against'] ?? null,
    watchPaths: fm['watch-paths'] ?? null,
    headings: [...text.matchAll(/^#{1,3}\s+(.+)$/gm)].map((match) => match[1].trim()).slice(0, 12),
    adrNumber: adr?.[1] ?? null,
    sourceComments: text.includes('## Source comments'),
    lineRefs: (text.match(/:\d+(?:-\d+)?/g) || []).length,
    codeFences: (text.match(/```/g) || []).length,
    referrers: referrers.get(file).sort(),
    action,
    reason,
  }
})

const counts = inventory.reduce((acc, entry) => {
  acc[entry.action] = (acc[entry.action] || 0) + 1
  return acc
}, {})

const summary = {
  generatedAt: new Date().toISOString(),
  files: inventory.length,
  bytes: inventory.reduce((sum, entry) => sum + entry.bytes, 0),
  counts,
}

fs.mkdirSync(OUT_DIR, { recursive: true })
fs.writeFileSync(JSON_PATH, `${JSON.stringify({ summary, inventory }, null, 2)}\n`)

const lines = [
  '# Documentation disposition report',
  '',
  `- Files: ${summary.files}`,
  `- Bytes: ${summary.bytes}`,
  `- Counts: ${Object.entries(counts).map(([key, value]) => `${key}=${value}`).join(', ')}`,
  '',
  '| File | Bytes | Lines | Type | Status | Action | Reason | Referrers |',
  '|---|---:|---:|---|---|---|---|---:|',
  ...inventory.map((entry) =>
    `| \`${entry.file}\` | ${entry.bytes} | ${entry.lines} | ${entry.docType ?? '—'} | ${entry.status ?? '—'} | ${entry.action} | ${entry.reason} | ${entry.referrers.length} |`,
  ),
  '',
]
fs.writeFileSync(MD_PATH, lines.join('\n'))
console.log(`[doc-inventory] ${summary.files} files / ${summary.bytes} bytes -> ${path.relative(ROOT, JSON_PATH)}`)
console.log(`[doc-inventory] disposition table -> ${path.relative(ROOT, MD_PATH)}`)
