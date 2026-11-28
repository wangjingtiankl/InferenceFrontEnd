#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE_PATH = path.join(ROOT, '.comment-baseline.json');
const GENERATED = new Set([
  'src/types/openapi.d.ts',
  'src/lib/publicRateCard.generated.ts',
  'src/lib/gpuBands.generated.ts',
  'public/openapi.yaml',
  'public/openapi.json',
  'openapi.yaml',
  'pnpm-lock.yaml',
  'demo/pnpm-lock.yaml',
]);
const SCRIPT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs']);
const LINE_EXTENSIONS = new Set(['.yaml', '.yml', '.toml', '.conf', '.example']);
const DELIMITED_EXTENSIONS = new Set(['.css', '.html', '.svg']);
const SPECIAL_FILES = new Set(['Dockerfile', '.gitignore', '.dockerignore', '.gitattributes', '.zcodeignore', '.githooks/pre-push']);
const DIRECTIVE = /^(?:#!|\/\/\/\s*<reference\b|(?:#|\/\/|\/\*|<!--)\s*(?:@(?:ts-ignore|ts-expect-error|ts-nocheck|vite-ignore|vitest|webpack|rollup|biome|deno|generated|__PURE__)|(?:eslint|oxlint)-(?:disable|enable)(?:-next-line|-line)?|prettier-ignore(?:-start|-end)?|shellcheck\s+disable(?:\s|=)|(?:c8|v8|istanbul)\s+ignore\b|(?:sourceMappingURL|sourceURL)=|syntax=|SPDX-License-Identifier\b|Copyright\b|Licensed under\b))/i;

export function isInScope(file) {
  if (GENERATED.has(file)) return false;
  if (file.split('/').some((part) => ['node_modules', 'dist', '.git', '.tmp', 'coverage'].includes(part))) return false;
  if (file.startsWith('demo/out/')) return false;
  const ext = path.extname(file);
  return SCRIPT_EXTENSIONS.has(ext) || LINE_EXTENSIONS.has(ext) || DELIMITED_EXTENSIONS.has(ext) || SPECIAL_FILES.has(file);
}

function listFiles() {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .map((file) => file.trim())
    .filter(isInScope)
    .sort();
}

function fingerprint(text) {
  return createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex').slice(0, 32);
}

function lineOf(text, offset) {
  return text.slice(0, offset).split('\n').length;
}

function fullLineCount(text, start, end) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const nextLine = text.indexOf('\n', end);
  const lineEnd = nextLine === -1 ? text.length : nextLine;
  const startLine = lineOf(text, start);
  const endLine = lineOf(text, Math.max(start, end - 1));
  const before = text.slice(lineStart, start).trim() === '';
  const after = text.slice(end, lineEnd).trim() === '';
  if (startLine === endLine) return before && after ? 1 : 0;
  return (before ? 1 : 0) + (after ? 1 : 0) + endLine - startLine - 1;
}

function makeComment(file, text, start, end, kind) {
  const raw = text.slice(start, end);
  return {
    file,
    start,
    end,
    line: lineOf(text, start),
    endLine: lineOf(text, Math.max(start, end - 1)),
    kind,
    text: raw,
    hash: fingerprint(raw),
    directive: DIRECTIVE.test(raw.trim()),
    fullLines: fullLineCount(text, start, end),
  };
}

export function extractScriptComments(file, text, from = 0, to = text.length) {
  const sourceText = text.slice(from, to);
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : /\.(?:js|mjs|cjs)$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true, kind);
  const comments = new Map();
  const literals = [];
  const literalKinds = new Set([
    ts.SyntaxKind.StringLiteral,
    ts.SyntaxKind.NoSubstitutionTemplateLiteral,
    ts.SyntaxKind.TemplateHead,
    ts.SyntaxKind.TemplateMiddle,
    ts.SyntaxKind.TemplateTail,
    ts.SyntaxKind.RegularExpressionLiteral,
    ts.SyntaxKind.JsxText,
  ]);
  const collectLiterals = (node) => {
    if (literalKinds.has(node.kind)) literals.push([node.getStart(source), node.getEnd()]);
    ts.forEachChild(node, collectLiterals);
  };
  collectLiterals(source);
  const add = (start, end, scanned = false) => {
    if (start == null || end == null || literals.some(([literalStart, literalEnd]) => start >= literalStart && start < literalEnd)) return;
    if (scanned && [...comments.values()].some((comment) => from + start >= comment.start && from + start < comment.end)) return;
    comments.set(`${start}:${end}`, makeComment(file, text, from + start, from + end, sourceText.slice(start, start + 2)));
  };
  const addRanges = (ranges) => {
    for (const range of ranges ?? []) add(range.pos, range.end);
  };
  const visit = (node) => {
    if (literalKinds.has(node.kind)) literals.push([node.getStart(source), node.getEnd()]);
    addRanges(ts.getLeadingCommentRanges(sourceText, node.getFullStart()));
    addRanges(ts.getTrailingCommentRanges(sourceText, node.getEnd()));
    ts.forEachChild(node, visit);
    for (const child of node.getChildren(source)) {
      if (child.kind > ts.SyntaxKind.LastToken) {
        if (child.kind === ts.SyntaxKind.SyntaxList) visit(child);
        continue;
      }
      addRanges(ts.getLeadingCommentRanges(sourceText, child.getFullStart()));
      addRanges(ts.getTrailingCommentRanges(sourceText, child.getEnd()));
    }
  };
  visit(source);
  addRanges(ts.getLeadingCommentRanges(sourceText, sourceText.length));
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, kind === ts.ScriptKind.TSX ? ts.LanguageVariant.JSX : ts.LanguageVariant.Standard, sourceText);
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) {
      add(scanner.getTokenPos(), scanner.getTextPos(), true);
    }
  }
  return [...comments.values()].sort((a, b) => a.start - b.start);
}

export function extractDelimitedComments(file, text, open, close, kind = open, from = 0, to = text.length) {
  const comments = [];
  const source = text.slice(from, to);
  let quote = null;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (!source.startsWith(open, index)) continue;
    const end = source.indexOf(close, index + open.length);
    if (end === -1) break;
    comments.push(makeComment(file, text, from + index, from + end + close.length, kind));
    index = end + close.length - 1;
  }
  return comments;
}

export function extractLineComments(file, text, marker) {
  const comments = [];
  let quote = null;
  let start = 0;
  for (let index = 0; index <= text.length; index += 1) {
    const char = text[index];
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    const yamlBoundary = marker !== '#' || index === start || /\s/.test(text[index - 1] ?? '');
    if (char === marker && yamlBoundary) {
      let end = text.indexOf('\n', index);
      if (end === -1) end = text.length;
      comments.push(makeComment(file, text, index, end, marker));
      index = end;
      start = end + 1;
      continue;
    }
    if (char === '\n') start = index + 1;
  }
  return comments;
}

export function extractMarkupComments(file, text) {
  const comments = [];
  let index = 0;
  while (index < text.length) {
    const start = text.indexOf('<', index);
    if (start === -1) break;
    if (text.startsWith('<!--', start)) {
      const end = text.indexOf('-->', start + 4);
      if (end === -1) break;
      comments.push(makeComment(file, text, start, end + 3, '<!--'));
      index = end + 3;
      continue;
    }
    const tag = /^<\s*(\/?)\s*([A-Za-z][\w:-]*)\b/.exec(text.slice(start));
    if (!tag) {
      index = start + 1;
      continue;
    }
    const closing = tag[1] === '/';
    const name = tag[2].toLowerCase();
    let quote = null;
    let cursor = start + tag[0].length;
    for (; cursor < text.length; cursor += 1) {
      const char = text[cursor];
      if (quote) {
        if (char === '\\') cursor += 1;
        else if (char === quote) quote = null;
      } else if (char === '"' || char === "'") quote = char;
      else if (char === '>') break;
    }
    if (cursor === text.length) break;
    const tagEnd = cursor + 1;
    const selfClosing = /\/\s*$/.test(text.slice(start, tagEnd));
    if (!closing && !selfClosing && (name === 'style' || name === 'script')) {
      const closePattern = new RegExp(`<\\/\\s*${name}\\s*>`, 'gi');
      closePattern.lastIndex = tagEnd;
      const close = closePattern.exec(text);
      const bodyEnd = close?.index ?? text.length;
      const openingTag = text.slice(start, tagEnd);
      if (name === 'style') {
        comments.push(...extractDelimitedComments(file, text, '/*', '*/', '/*', tagEnd, bodyEnd));
      } else if (!/\btype\s*=\s*["']?(?:importmap|application\/(?:ld\+json|json)|text\/plain)/i.test(openingTag)) {
        comments.push(...extractScriptComments(file, text, tagEnd, bodyEnd));
      }
      index = close ? close.index + close[0].length : text.length;
      continue;
    }
    index = tagEnd;
  }
  return comments.sort((a, b) => a.start - b.start);
}

export function extractComments(file, text) {
  const ext = path.extname(file);
  if (SCRIPT_EXTENSIONS.has(ext)) return extractScriptComments(file, text);
  if (DELIMITED_EXTENSIONS.has(ext)) {
    return ext === '.html' || ext === '.svg'
      ? extractMarkupComments(file, text)
      : extractDelimitedComments(file, text, '/*', '*/');
  }
  if (LINE_EXTENSIONS.has(ext) || SPECIAL_FILES.has(file)) return extractLineComments(file, text, '#');
  return [];
}

export function scanComments() {
  return listFiles().flatMap((file) => extractComments(file, fs.readFileSync(path.join(ROOT, file), 'utf8')));
}

function baselineFiles(comments) {
  const files = {};
  for (const comment of comments) {
    if (comment.directive) continue;
    (files[comment.file] ??= []).push(comment.hash);
  }
  for (const hashes of Object.values(files)) hashes.sort();
  return files;
}

export function compareBaseline(comments, baseline) {
  const current = baselineFiles(comments);
  const violations = [];
  for (const [file, hashes] of Object.entries(current)) {
    const allowed = [...(baseline.files[file] ?? [])];
    for (const hash of hashes) {
      const index = allowed.indexOf(hash);
      if (index === -1) violations.push({ file, hash });
      else allowed.splice(index, 1);
    }
  }
  return violations;
}

function writeBaseline(comments) {
  const payload = {
    version: 1,
    note: 'Reviewed non-directive comment fingerprints; entries may only be removed by check:comments --update-baseline.',
    files: baselineFiles(comments),
  };
  fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`);
}

function check() {
  if (!fs.existsSync(BASELINE_PATH)) {
    console.error('check-comments: missing .comment-baseline.json; review comments, then run check:comments --update-baseline.');
    process.exitCode = 1;
    return;
  }
  const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  const comments = scanComments().filter((comment) => !comment.directive);
  const violations = compareBaseline(comments, baseline);
  const baselineCount = Object.values(baseline.files).reduce((sum, hashes) => sum + hashes.length, 0);
  if (violations.length === 0) {
    console.log(`check-comments: PASS — ${comments.length} reviewed comments (${baselineCount} baseline entries; ${baselineCount - comments.length} retired).`);
    return;
  }
  console.error(`check-comments: FAIL — ${violations.length} unreviewed comment(s):`);
  for (const violation of violations) {
    const comment = comments.find((entry) => entry.file === violation.file && entry.hash === violation.hash);
    console.error(`  ${violation.file}:${comment.line} ${comment.text.split('\n')[0].slice(0, 160)}`);
  }
  console.error('check-comments: remove the comment or move its decision to an ADR; update the baseline only after review.');
  process.exitCode = 1;
}

function inventory(output) {
  const comments = scanComments();
  const payload = {
    generatedAt: new Date().toISOString(),
    files: listFiles().length,
    comments: comments.length,
    nonDirectiveComments: comments.filter((comment) => !comment.directive).length,
    fullCommentLines: comments.reduce((sum, comment) => sum + comment.fullLines, 0),
    entries: comments,
  };
  const json = `${JSON.stringify(payload, null, 2)}\n`;
  if (output) fs.writeFileSync(output, json);
  else process.stdout.write(json);
  if (output) console.log(`comment inventory: ${comments.length} comments in ${payload.files} files -> ${output}`);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--inventory')) {
    const outputIndex = args.indexOf('--output');
    inventory(outputIndex === -1 ? null : path.resolve(ROOT, args[outputIndex + 1]));
  } else if (args.includes('--update-baseline')) {
    writeBaseline(scanComments());
    console.log('check-comments: baseline updated from reviewed working tree.');
  } else check();
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
