#!/usr/bin/env node









import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const STALE_COMMITS = Number(process.env.DOC_STALE_COMMITS || 5);
const STRICT = process.env.DOC_STRICT === '1';
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.tmp', 'coverage']);



const PATHLIKE = /`([A-Za-z0-9@._/-]+\.(?:md|markdown|yaml|yml|json|mjs|cjs|ts|tsx|css))(?::[A-Za-z0-9_-]+)?`/g;
const MD_LINK = /\[[^\]]*\]\(([^)\s]+)\)/g;
const STRIKE = /~~/g;
const MD_DIRS = [ROOT, path.join(ROOT, 'docs'), path.join(ROOT, 'mock')];

const out = [];
let errors = 0;
let warnings = 0;

const report = (level, file, msg) => {
  if (level === 'err') errors += 1;
  if (level === 'warn') warnings += 1;
  out.push(`[${level.padEnd(4)}] ${path.relative(ROOT, file) || '.'}: ${msg}`);
};

const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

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

function listMarkdown() {
  const files = [];
  for (const dir of MD_DIRS) {
    if (!fs.existsSync(dir)) continue;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isFile() && ent.name.endsWith('.md')) files.push(path.join(dir, ent.name));
    }
  }
  return files;
}

function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m) return {};
  try {
    const fm = parseYaml(m[1]);
    return fm && typeof fm === 'object' ? fm : {};
  } catch {
    return {};
  }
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

const head = (() => {
  try { return git(['rev-parse', 'HEAD']); } catch { return null; }
})();

if (!head) {
  console.log('check-docs: git unavailable — freshness checks skipped, running link checks only.');
}

for (const file of listMarkdown()) {
  const text = fs.readFileSync(file, 'utf8');
  const fm = frontmatter(text);
  checkPaths(file, text, fm);
  checkTruth(file, text, fm);
  if (head) checkFreshness(file, fm);
}

for (const line of out) console.log(line);
console.log(`\ncheck-docs: ${errors} error(s), ${warnings} warning(s)`);
if (errors > 0 || (STRICT && warnings > 0)) process.exit(1);
