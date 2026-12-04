#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const CANONICAL_FILE = 'AGENTS.md'
export const POINTER_FILES = ['.agent/worker-brief.md', '.claude/skills/delete-comment/SKILL.md']
export const LIMITS = Object.freeze({ lines: 80, bytes: 4096 })

export function measureContext(text) {
  const normalized = text.replaceAll('\r\n', '\n')
  const body = normalized.trimEnd()
  return {
    lines: body ? body.split('\n').length : 0,
    bytes: Buffer.byteLength(normalized, 'utf8'),
  }
}

export function budgetViolations(file, text, limits = LIMITS) {
  const measured = measureContext(text)
  const violations = []
  if (measured.lines > limits.lines) {
    violations.push(
      `${file} has ${measured.lines} lines (max ${limits.lines}); global instructions load on every task. ` +
        'Move scoped detail to docs/agents/<topic>.md and keep only commands, architecture, and irreducible traps.',
    )
  }
  if (measured.bytes > limits.bytes) {
    violations.push(
      `${file} has ${measured.bytes} UTF-8 bytes (max ${limits.bytes}); global instructions load on every task. ` +
        'Retire duplicated prose or move it to an on-demand docs/agents/ file.',
    )
  }
  return violations
}

export function pointerViolations(file, text) {
  return text.includes(CANONICAL_FILE)
    ? []
    : [
        `${file} does not point to ${CANONICAL_FILE}; shared guidance must have one source. ` +
          `Start with "Read ${CANONICAL_FILE} first" and keep only mechanics unique to this surface.`,
      ]
}

function read(relativePath) {
  const absolutePath = path.join(ROOT, relativePath)
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`${relativePath} is missing; restore it or remove it from the agent-context guard's surface list.`)
  }
  return fs.readFileSync(absolutePath, 'utf8')
}

function main() {
  const violations = []
  let canonical = ''
  try {
    canonical = read(CANONICAL_FILE)
    violations.push(...budgetViolations(CANONICAL_FILE, canonical))
  } catch (error) {
    violations.push(error instanceof Error ? error.message : String(error))
  }

  for (const file of POINTER_FILES) {
    try {
      violations.push(...pointerViolations(file, read(file)))
    } catch (error) {
      violations.push(error instanceof Error ? error.message : String(error))
    }
  }

  if (canonical) {
    const measured = measureContext(canonical)
    console.log(`[check:agent-context] ${CANONICAL_FILE}: ${measured.lines} lines, ${measured.bytes} bytes`)
  }
  console.log(`[check:agent-context] pointer surfaces: ${POINTER_FILES.length}`)

  if (violations.length > 0) {
    for (const violation of violations) console.error(`[check:agent-context] FAIL — ${violation}`)
    process.exitCode = 1
    return
  }
  console.log(`[check:agent-context] PASS — canonical guidance is within ${LIMITS.lines} lines / ${LIMITS.bytes} bytes`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main()
