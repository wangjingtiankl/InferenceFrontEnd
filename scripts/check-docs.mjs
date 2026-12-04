#!/usr/bin/env node









import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse as parseYaml } from 'yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const STALE_COMMITS = Number(process.env.DOC_STALE_COMMITS || 5);
const STRICT = process.env.DOC_STRICT === '1';
const REPORT_ONLY = process.argv.includes('--report-only');
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.tmp', 'coverage']);
const ROOT_DOCS = ['AGENTS.md', 'README.md', 'PRODUCT.md', 'DESIGN.md', 'GLOSSARY.md', 'frontend-contract.md'];
const EXTRA_DOCS = [path.join(ROOT, 'docs', 'deploy.md'), path.join(ROOT, 'mock', 'README.md'), path.join(ROOT, 'demo', 'README.md')];
const AGENTS_DIR = path.join(ROOT, 'docs', 'agents');
const ADR_DIR = path.join(ROOT, 'docs', 'adr');
const ARCHIVE_DIRS = new Set([path.join(ROOT, 'docs', 'archive'), path.join(ADR_DIR, 'archive')]);
const DOC_TYPES = new Set(['guide', 'runbook', 'product', 'design', 'contract', 'reference-index', 'decision-record', 'change-spec', 'archive']);

const PATHLIKE = /`([A-Za-z0-9@._/-]+\.(?:md|markdown|yaml|yml|json|mjs|cjs|ts|tsx|css))(?::[A-Za-z0-9_-]+)?`/g;
const MD_LINK = /\[[^\]]*\]\(([^)\s]+)\)/g;
const STRIKE = /~~/g;

const out = [];
let errors = 0;
let warnings = 0;

const report = (level, file, msg) => {
  if (level === 'err') errors += 1;
  if (level === 'warn') warnings += 1;
  out.push(`[${level.padEnd(4)}] ${path.relative(ROOT, file) || '.'}: ${msg}`);
};

const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function buildFileIndex() {
  const index = new Map();
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isDirectory()) {
        if (!SKIP_DIRS.has(ent.name)) walk(path.join(dir, ent.name));
      } else if (/\.(md|markdown|yaml|yml|json|mjs|cjs|ts|tsx|css)$/.test(ent.name)) {
        const abs = path.join(dir, ent.name);
        const list = index.get(ent.name) || [];
        list.push(abs);
        index.set(ent.name, list);
      }
    }
  };
  walk(ROOT);
  return index;
}

const FILE_INDEX = buildFileIndex();

function walkMarkdown(dir, files = []) {
  if (!fs.existsSync(dir) || ARCHIVE_DIRS.has(dir)) return files;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, ent.name);
    if (ent.isDirectory()) walkMarkdown(absolute, files);
    else if (ent.isFile() && ent.name.endsWith('.md')) files.push(absolute);
  }
  return files;
}

export function listMarkdown() {
  const files = ROOT_DOCS.map((file) => path.join(ROOT, file)).filter((file) => fs.existsSync(file));
  const docsDir = path.join(ROOT, 'docs');
  if (fs.existsSync(docsDir)) {
    for (const ent of fs.readdirSync(docsDir, { withFileTypes: true })) {
      if (ent.isFile() && ent.name.endsWith('.md')) files.push(path.join(docsDir, ent.name));
    }
  }
  files.push(...walkMarkdown(AGENTS_DIR));
  files.push(...EXTRA_DOCS.filter((file) => fs.existsSync(file)));
  if (fs.existsSync(ADR_DIR)) {
    for (const ent of fs.readdirSync(ADR_DIR, { withFileTypes: true })) {
      if (ent.isFile() && ent.name.endsWith('.md')) files.push(path.join(ADR_DIR, ent.name));
    }
  }
  return [...new Set(files.map((file) => path.resolve(file)))].sort();
}

export function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return {};
  try {
    const fm = parseYaml(m[1]);
    return fm && typeof fm === 'object' ? fm : {};
  } catch {
    return {};
  }
}

export function relativeDocPath(file) {
  return path.relative(ROOT, file).replaceAll('\\', '/');
}

export function isAdrFile(file) {
  return /^docs\/adr\/\d{4}-.*\.md$/.test(relativeDocPath(file));
}

export function normalizeWatchPaths(value) {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(',').map((item) => item.trim()).filter(Boolean);
  return [];
}

export function globToRegExp(glob) {
  const normalized = glob.replaceAll('\\', '/').replace(/^\.\//, '');
  let pattern = '';
  for (let index = 0; index < normalized.length; index++) {
    const char = normalized[index];
    if (char === '*') {
      if (normalized[index + 1] === '*') {
        pattern += '.*';
        index++;
      } else pattern += '[^/]*';
    } else if (char === '?') pattern += '[^/]';
    else pattern += /[\\^$.*+?()[\]{}|]/.test(char) ? `\\${char}` : char;
  }
  return new RegExp(`^${pattern}$`);
}

export function measureText(text) {
  const normalized = text.replaceAll('\r\n', '\n');
  const body = normalized.trimEnd();
  return { lines: body ? body.split('\n').length : 0, bytes: Buffer.byteLength(normalized, 'utf8') };
}

export function schemaViolations(file, text, fm) {
  if (isAdrFile(file)) return [];
  const rel = relativeDocPath(file);
  const violations = [];
  if (!fm['doc-type']) violations.push('missing doc-type; add guide, runbook, product, design, contract, or reference-index.');
  else if (!DOC_TYPES.has(fm['doc-type'])) violations.push(`invalid doc-type "${fm['doc-type']}"; use one of ${[...DOC_TYPES].join(', ')}.`);
  if (!fm.status) violations.push('missing status; add status: living for current documents.');
  if (!fm.owner) violations.push('missing owner; name the code path or team responsible for re-verification.');
  if (!fm['last-verified']) violations.push('missing last-verified; add the date the content was checked.');
  if (!fm['verified-against']) violations.push('missing verified-against; add the full HEAD SHA used for verification.');
  if (normalizeWatchPaths(fm['watch-paths']).length === 0) violations.push('missing watch-paths; list the code paths whose changes must trigger re-verification.');
  if (fm['verified-worktree'] !== undefined && typeof fm['verified-worktree'] !== 'boolean') violations.push('verified-worktree must be true or false.');
  if (rel.startsWith('docs/agents/') && !fm.trigger) violations.push('missing trigger; state which task should read this scoped guide.');
  if (String(fm.status).includes('point-in-time') || fm['doc-type'] === 'change-spec' || fm['doc-type'] === 'archive') {
    violations.push('active documentation is point-in-time; move it under docs/archive/ and remove it from the active index.');
  }
  if (rel === 'docs/key-files.md' && fm['doc-type'] === 'reference-index') {
    violations.push('reference-index documents must be generated or removed; do not hand-maintain a code mirror.');
  }
  return violations;
}

export function worktreeVerificationActive(fm, sha, headSha) {
  return fm['verified-worktree'] === true && sha === headSha
}

export function watchedPathViolations(file, fm, changedPaths) {
  const watches = normalizeWatchPaths(fm['watch-paths']);
  if (watches.length === 0 || changedPaths.length === 0) return [];
  const matchers = watches.map(globToRegExp);
  const hits = changedPaths.filter((changed) => matchers.some((matcher) => matcher.test(changed)));
  if (hits.length === 0) return [];
  return [`watched paths changed since verification: ${hits.join(', ')}. Re-read this document, update it, and bump verified-against to current HEAD.`];
}

export function budgetLimits(file) {
  const rel = relativeDocPath(file);
  if (rel === 'AGENTS.md') return { lines: 80, bytes: 4096 };
  if (rel.startsWith('docs/agents/')) return { lines: 120, bytes: 8192 };
  if (rel === 'frontend-contract.md') return { lines: Infinity, bytes: 12288 };
  if (rel === 'docs/deploy.md' || rel === 'mock/README.md' || rel === 'demo/README.md') return { lines: Infinity, bytes: 16384 };
  if (rel === 'PRODUCT.md' || rel === 'DESIGN.md') return { lines: Infinity, bytes: 16384 };
  if (rel === 'GLOSSARY.md') return { lines: Infinity, bytes: 8192 };
  if (rel === 'docs/adr/README.md') return { lines: Infinity, bytes: 16384 };
  if (isAdrFile(file)) return { lines: 120, bytes: 8192 };
  return { lines: 500, bytes: 16384 };
}

export function budgetViolations(file, text) {
  const limits = budgetLimits(file)
  if (!limits) return []
  const measured = measureText(text)
  const violations = []
  if (measured.lines > limits.lines) violations.push(`has ${measured.lines} lines (max ${limits.lines}); split, archive, or remove derivable detail.`)
  if (measured.bytes > limits.bytes) violations.push(`has ${measured.bytes} UTF-8 bytes (max ${limits.bytes}); compress, archive history, or point to code/tests.`)
  return violations
}

export function adrViolations(file, text, fm) {
  if (!isAdrFile(file)) return []
  const violations = []
  if (!['accepted', 'superseded', 'deprecated'].includes(fm.status)) violations.push('invalid ADR status; use accepted, superseded, or deprecated.')
  for (const heading of ['Context', 'Decision', 'Consequences']) {
    if (!new RegExp(`^##\\s+${heading}\\s*$`, 'm').test(text)) violations.push(`missing ## ${heading}; an ADR must record the decision, not just implementation notes.`)
  }
  if (text.includes('## Source comments')) violations.push('Source comments appendix belongs in docs/adr/archive/; keep the active ADR focused on context, decision, and consequences.')
  if (fm.status === 'superseded' && !fm['superseded-by']) violations.push('superseded ADR must name its replacement in superseded-by.')
  return violations
}

export function markdownLinkTargets(text) {
  return [...text.matchAll(MD_LINK)].map((match) => match[1]).filter((target) => !/^(?:https?:|mailto:|#|[A-Za-z]:)/.test(target))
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
      violations.push({ file, message: 'active ADR is missing from docs/adr/index.json; run pnpm gen:adr-index or archive it.' })
    }
  }
  return violations
}

function resolveToken(token, file) {
  const rel = token.replace(/^\.\//, '');
  const direct = rel.startsWith('../')
    ? [path.resolve(path.dirname(file), rel)]
    : [path.resolve(ROOT, rel), path.resolve(path.dirname(file), rel)];
  for (const c of direct) if (fs.existsSync(c)) return { ok: true };

  const matches = (FILE_INDEX.get(path.basename(rel)) || []).filter((p) => p.replaceAll('\\', '/').endsWith(rel));
  if (matches.length === 1) return { ok: true };
  if (matches.length > 1) return { ok: false, reason: `ambiguous (${matches.length} candidates)` };
  return { ok: false, reason: 'not found' };
}

function checkPaths(file, text, fm) {
  const backendScoped = fm['paths-scope'] === 'backend';




  const retired = new Set(
    String(fm['paths-retired'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
  for (const m of text.matchAll(MD_LINK)) {
    const target = m[1];
    if (/^(https?:|mailto:|#)/.test(target) || /^[A-Za-z]:/.test(target)) continue;
    const clean = target.split('#')[0];
    if (!clean) continue;
    if (!resolveToken(clean, file).ok) report('err', file, `markdown link target not found: ${target}`);
  }
  if (isAdrFile(file)) return;
  for (const m of text.matchAll(PATHLIKE)) {
    const token = m[1];
    const res = resolveToken(token, file);
    if (res.ok) continue;
    if (backendScoped) report('info', file, `backend-repo path (paths-scope: backend): ${token}`);
    else if (token.startsWith('docs/')) report('info', file, `backend-repo path (not expected locally): ${token}`);
    else if (retired.has(path.basename(token)))
      report('info', file, `declared retired path (paths-retired): ${token}`);
    else report('warn', file, `repo path ${res.reason}: ${token}`);
  }
}

function checkTruth(file, text, fm) {
  if (fm['status']) return;
  const hits = (text.match(STRIKE) || []).length;
  if (hits) report('err', file, `${hits} strike-markup delimiter(s) (~~) — truth surfaces state only what is true today; rewrite, keep history in git/ADRs`);
}


function body(text) {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text);
  return (m ? text.slice(m[0].length) : text).replace(/\r\n/g, '\n').trim();
}


function stampOf(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return null;
  try {
    const fm = parseYaml(m[1]);
    return fm && typeof fm === 'object' ? (fm['verified-against'] ?? null) : null;
  } catch {
    return null;
  }
}

function checkFreshness(file, fm) {
  const sha = fm['verified-against'];
  if (!sha) {
    if (fm['last-verified']) report('info', file, `has last-verified but no verified-against — stamp incomplete`);
    return;
  }
  if (!/^[0-9a-f]{40}$/.test(sha)) {
    report('err', file, `verified-against is not a full 40-hex sha: ${sha}`);
    return;
  }
  let behind;
  try {
    git(['merge-base', '--is-ancestor', sha, 'HEAD']);
    behind = Number(git(['rev-list', '--count', `${sha}..HEAD`]));
  } catch {
    report('err', file, `verified-against ${sha.slice(0, 8)} is not an ancestor of HEAD`);
    return;
  }









  const rel = path.relative(ROOT, file).replaceAll('\\', '/');
  const history = git(['log', '--format=%H', '--', rel]).split('\n').filter(Boolean);
  for (const c of history) {
    let atC;
    let atParent;
    let parentSha;
    try {
      atC = git(['show', `${c}:${rel}`]);
      atParent = git(['show', `${c}^:${rel}`]);
      parentSha = git(['rev-parse', `${c}^`]);
    } catch {
      continue;
    }
    if (body(atC) === body(atParent)) continue;







    const stampIsNewer = (() => {
      try {
        git(['merge-base', '--is-ancestor', c, sha]);
        return true;
      } catch {
        return false;
      }
    })();
    if (stampOf(atC) !== parentSha && !stampIsNewer) {
      report(
        'err',
        file,
        `the body changed in ${c.slice(0, 8)} and the stamp (${sha.slice(0, 8)}) is older than that edit — re-verify the doc and bump the stamp to the tree it was written against (${parentSha.slice(0, 8)})`,
      );
    }
    break;
  }


  const headSha = git(['rev-parse', 'HEAD']);
  try {
    const atHead = git(['show', `HEAD:${rel}`]);
    const current = fs.readFileSync(file, 'utf8');
    if (body(atHead) !== body(current) && stampOf(current) !== headSha) {
      report(
        'err',
        file,
        `the body has an uncommitted change without re-verifying it — the stamp must name the tree it was written against (${headSha.slice(0, 8)})`,
      );
    }
  } catch {

  }
  if (behind > STALE_COMMITS) {




    if (typeof fm['status'] === 'string' && fm['status'].includes('point-in-time')) return;
    const days = fm['last-verified'] ? Math.floor((Date.now() - new Date(fm['last-verified'])) / 86400000) : '?';
    report(STRICT ? 'err' : 'warn', file, `verified-against ${sha.slice(0, 8)} is ${behind} commits behind HEAD (>${STALE_COMMITS}; last-verified ${days}d ago) — re-verify and bump the stamp`);
  }
}

const changedPathCache = new Map();

function changedPathsSince(sha) {
  if (changedPathCache.has(sha)) return changedPathCache.get(sha);
  const split = (value) => value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
  const paths = [
    ...split(git(['diff', '--name-only', `${sha}..HEAD`])),
    ...split(git(['diff', '--name-only', 'HEAD'])),
    ...split(git(['ls-files', '--others', '--exclude-standard'])),
  ];
  const unique = [...new Set(paths)].sort();
  changedPathCache.set(sha, unique);
  return unique;
}

function checkWatchPaths(file, fm) {
  const sha = fm['verified-against'];
  if (!sha || !/^[0-9a-f]{40}$/.test(sha)) return;
  try {
    git(['merge-base', '--is-ancestor', sha, 'HEAD']);
  } catch {
    return;
  }
  if (worktreeVerificationActive(fm, sha, head)) return;
  for (const violation of watchedPathViolations(file, fm, changedPathsSince(sha))) {
    report(STRICT ? 'err' : 'warn', file, violation);
  }
}

const head = (() => {
  try { return git(['rev-parse', 'HEAD']); } catch { return null; }
})();

export function main() {
  const files = listMarkdown();
  const entries = files.map((file) => {
    const text = fs.readFileSync(file, 'utf8');
    return { file, text, fm: frontmatter(text) };
  });
  const adrSourceFiles = [];
  const adrBudgetFiles = [];

  if (!head) console.log('check-docs: git unavailable — freshness checks skipped, running link checks only.');

  for (const { file, text, fm } of entries) {
    checkPaths(file, text, fm);
    checkTruth(file, text, fm);
    if (head && !isAdrFile(file)) checkFreshness(file, fm);
    for (const violation of schemaViolations(file, text, fm)) report(STRICT ? 'err' : 'warn', file, violation);
    if (head) checkWatchPaths(file, fm);
    for (const violation of budgetViolations(file, text)) {
      if (isAdrFile(file)) {
        if (!adrBudgetFiles.includes(file)) adrBudgetFiles.push(file);
      } else report(STRICT ? 'err' : 'warn', file, violation);
    }
    for (const violation of adrViolations(file, text, fm)) {
      if (violation.startsWith('Source comments appendix')) adrSourceFiles.push(file);
      else report(STRICT ? 'err' : 'warn', file, violation);
    }
  }

  const agentsFile = path.join(ROOT, 'AGENTS.md');
  const scopedFiles = entries.map((entry) => entry.file).filter((file) => relativeDocPath(file).startsWith('docs/agents/'));
  if (fs.existsSync(agentsFile)) {
    const agentsText = fs.readFileSync(agentsFile, 'utf8');
    for (const violation of agentIndexViolations(agentsText, scopedFiles)) report(STRICT ? 'err' : 'warn', violation.file, violation.message);
  }

  const adrFiles = entries.map((entry) => entry.file).filter(isAdrFile);
  const adrIndexPath = path.join(ADR_DIR, 'index.json');
  if (fs.existsSync(adrIndexPath)) {
    try {
      const index = JSON.parse(fs.readFileSync(adrIndexPath, 'utf8'));
      for (const violation of adrIndexViolations(index, adrFiles)) report(STRICT ? 'err' : 'warn', violation.file, violation.message);
    } catch (error) {
      report('err', adrIndexPath, `cannot parse generated ADR index: ${error.message}`);
    }
  } else {
    report('err', adrIndexPath, 'missing generated ADR index; run pnpm gen:adr-index.');
  }

  const nonAdrBytes = entries.filter((entry) => !isAdrFile(entry.file)).reduce((sum, entry) => sum + Buffer.byteLength(entry.text), 0);
  if (nonAdrBytes > 153600) report(STRICT ? 'err' : 'warn', ROOT, `active non-ADR documentation is ${nonAdrBytes} bytes (target 153600); archive history, delete code mirrors, or compress current guides.`);
  const agentsBytes = entries.filter((entry) => relativeDocPath(entry.file).startsWith('docs/agents/')).reduce((sum, entry) => sum + Buffer.byteLength(entry.text), 0);
  if (agentsBytes > 12288) report(STRICT ? 'err' : 'warn', AGENTS_DIR, `docs/agents total is ${agentsBytes} bytes (max 12288); move detail to ADRs/archive or point to tests.`);

  if (adrSourceFiles.length > 0) {
    report(STRICT ? 'err' : 'warn', ADR_DIR, `${adrSourceFiles.length} active ADRs contain Source comments appendices; move them to docs/adr/archive/. First: ${adrSourceFiles.slice(0, 5).map(relativeDocPath).join(', ')}${adrSourceFiles.length > 5 ? `, +${adrSourceFiles.length - 5} more` : ''}.`);
  }
  if (adrBudgetFiles.length > 0) {
    report(STRICT ? 'err' : 'warn', ADR_DIR, `${adrBudgetFiles.length} active ADRs exceed 120 lines or 8192 bytes; split, merge, or archive them. First: ${adrBudgetFiles.slice(0, 5).map(relativeDocPath).join(', ')}${adrBudgetFiles.length > 5 ? `, +${adrBudgetFiles.length - 5} more` : ''}.`);
  }

  for (const line of out) console.log(line);
  console.log(`\ncheck-docs: ${errors} error(s), ${warnings} warning(s)`);
  if (REPORT_ONLY) {
    console.log('check-docs: report-only mode; violations are not blocking.');
    return;
  }
  if (errors > 0 || (STRICT && warnings > 0)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
