#!/usr/bin/env node
// Doc guard — freshness of `verified-against` stamps + relative-link integrity + doc-truth.
// Errors (exit 1): verified-against not 40-hex / not a HEAD ancestor; a doc's BODY changed
//   after its stamp (the stamp is a lie — re-verify and bump it); markdown-link target missing;
//   legacy strike markup (~~) in a truth surface — rewrite to current truth, keep history in git/ADRs.
// Warnings (exit 0 unless DOC_STRICT=1): stamp > DOC_STALE_COMMITS behind HEAD (point-in-time records exempt); repo path not found.
// Info (never fails): `docs/…` paths (convention: backend repo) or files declaring `paths-scope: backend`;
//   a path the doc declares retired (`paths-retired:`).
// Exempt from the ~~ ban: `status:`-frontmatter point-in-time records (docs/archive/ is never scanned).
// Bare filenames and suffix paths resolve via a unique-match index over the repo (badge.tsx → src/components/ui/badge.tsx).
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

// Only inline paths with doc/code extensions; `:Symbol` suffix allowed (`src/lib/nav.ts:NAV_ITEMS`).
// Tokens with spaces/colons in the path itself (e.g. `F:/InferenceAndTrain/...`) never match → skipped.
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
  const index = new Map(); // basename → [absolute paths]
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
  // Fuzzy: unique basename or suffix match inside the repo (`ui/input.tsx` → src/components/ui/input.tsx).
  const matches = (FILE_INDEX.get(path.basename(rel)) || []).filter((p) => p.replaceAll('\\', '/').endsWith(rel));
  if (matches.length === 1) return { ok: true };
  if (matches.length > 1) return { ok: false, reason: `ambiguous (${matches.length} candidates)` };
  return { ok: false, reason: 'not found' };
}

function checkPaths(file, text, fm) {
  const backendScoped = fm['paths-scope'] === 'backend';
  // A doc may NAME a path that no longer exists — a retired module, a file a
  // rewrite deleted. It declares them here, so "not found" is a fact the doc
  // already states rather than a pointer that rots. Matched by basename, so
  // `src/lib/reservedPackages.ts` and `reservedPackages.ts` both land.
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
  if (fm['status']) return; // status:* files are point-in-time records — exempt from the rewrite rule
  const hits = (text.match(STRIKE) || []).length;
  if (hits) report('err', file, `${hits} strike-markup delimiter(s) (~~) — truth surfaces state only what is true today; rewrite, keep history in git/ADRs`);
}

/** A doc's body — frontmatter stripped, line endings normalized. The stamp
 *  lives in the frontmatter, so comparing BODIES is what separates "the doc was
 *  edited" from "the stamp was bumped". The normalization matters: git stores
 *  LF while a working tree can hold CRLF (core.autocrlf), and git calls those
 *  the same file — so a raw comparison would read every doc as edited. */
function body(text) {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text);
  return (m ? text.slice(m[0].length) : text).replace(/\r\n/g, '\n').trim();
}

/** A doc's `verified-against` value. */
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
    git(['merge-base', '--is-ancestor', sha, 'HEAD']); // non-zero exit throws → not an ancestor
    behind = Number(git(['rev-list', '--count', `${sha}..HEAD`]));
  } catch {
    report('err', file, `verified-against ${sha.slice(0, 8)} is not an ancestor of HEAD`);
    return;
  }
  // A doc's body may only change in a commit that RE-VERIFIED it: the stamp in
  // that commit must name the tree the edit was made against (its parent).
  // This is the mechanical form of the repo's own rule ("bump both on
  // substantive edits") — without it a doc can be rewritten and its stamp keeps
  // pointing at a tree it no longer describes.
  //
  // The stamp can never be the commit that contains the body it verifies (the
  // sha changes when you amend), so the comparison is against the PARENT —
  // which is exactly "HEAD at edit time".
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
      continue; // the doc was added here — there is no earlier body to compare
    }
    if (body(atC) === body(atParent)) continue; // this commit did not touch the body
    // The doc is honest if EITHER:
    //   (a) the stamp names the tree the edit was made against (C's parent) —
    //       the convention, "verified-against = HEAD at edit time"; or
    //   (b) the stamp names a tree that INCLUDES the edit — the doc was
    //       re-verified afterwards (a stamp-only commit).
    // What it must NOT be: a tree older than the edit, with nobody looking
    // at the doc since — that is the stamp lying.
    const stampIsNewer = (() => {
      try {
        git(['merge-base', '--is-ancestor', c, sha]); // C is an ancestor of the stamp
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
    break; // only the newest body change matters
  }
  // The same rule for an edit still in the working tree: its stamp must name
  // HEAD, the tree it was written against.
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
    // the doc is not in HEAD yet — nothing to compare
  }
  if (behind > STALE_COMMITS) {
    // A point-in-time record describes the tree it was written against, not HEAD:
    // telling it to "re-verify and bump the stamp" asks for a stamp that would be
    // a lie (the record would then claim to describe the current code). Same
    // exemption the strike ban already gives `status:` files.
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
