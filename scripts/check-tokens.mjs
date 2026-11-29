#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const BASELINE_PATH = path.join(ROOT, '.token-baseline.json');


const CATEGORY_KEYS = ['bareRounded', 'oklch', 'tailwind', 'jsonStringify', 'hex'];


const GENERATED = ['src/types/openapi.d.ts'];

const LINE_PATTERNS = {
  bareRounded: /\brounded(?![-\w[])/g,
  oklch: /oklch\(/g,
  tailwind: /\b(zinc|emerald|amber|red|blue|slate|gray)-(50|100|200|300|400|500|600|700|800|900|950)\b/g,
  jsonStringify: /JSON\.stringify/g,
};

const HEX_CANDIDATE_RE = /#([0-9a-fA-F]{3,8})(?![\w-])/g;
const NON_COLOR_CALLS = new Set([
  'URL',
  'querySelector',
  'querySelectorAll',
  'closest',
  'matches',
  'getElementById',
]);
const ISSUE_PREFIX_RE = /(?:^|[\s([{"'`])(?:gh|issue|pr|bug|ticket|no\.?|version|ver\.?|v|版本|第)\s*$/i;
const CSS_FUNC_RE = /\b(?:linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient|drop-shadow|box-shadow|text-shadow|color-mix|var|light-dark)\s*\([^)]*$/i;
const CSS_DECL_OR_SHORTHAND_RE = /(?:(?:color|background|background-color|border|border-color|border-top|border-right|border-bottom|border-left|outline|fill|stroke|stop-color|box-shadow|text-shadow|caret-color|accent-color)\s*:\s*[^;]*$|(?:\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|deg|turn)\s+|\b(?:solid|dashed|dotted|double|groove|ridge|inset|outset|none|transparent|from|to|via)\s+))$/i;

const EXEMPT = {
  jsonStringify: (rel, line) =>

    rel === 'src/components/JsonViewer.tsx' ||
    rel === 'src/lib/format.ts' ||
    (line.includes('body:') && line.includes('JSON.stringify')) ||
    (line.includes('localStorage') && line.includes('JSON.stringify')),
};

function calledName(expression) {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return null;
}

function isNonColorLiteralContext(node) {
  let current = node;
  while (
    current.parent &&
    (ts.isAsExpression(current.parent) ||
      ts.isTypeAssertionExpression(current.parent) ||
      ts.isSatisfiesExpression(current.parent) ||
      ts.isNonNullExpression(current.parent) ||
      ts.isParenthesizedExpression(current.parent))
  ) {
    current = current.parent;
  }

  const parent = current.parent;
  if ((!ts.isCallExpression(parent) && !ts.isNewExpression(parent)) || parent.arguments[0] !== current) {
    return false;
  }
  return NON_COLOR_CALLS.has(calledName(parent.expression));
}

function tokenizeForHex(content, rel) {
  const sourceFile = ts.createSourceFile(
    rel.endsWith('.tsx') ? 'source.tsx' : 'source.ts',
    content,
    ts.ScriptTarget.Latest,
    true,
    rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const segments = [];

  const addSegment = (node, start, end, contextNode) => {
    if (isNonColorLiteralContext(contextNode)) return;
    const position = sourceFile.getLineAndCharacterOfPosition(start);
    segments.push({
      text: content.slice(start, end),
      line: position.line + 1,
      col: position.character + 1,
    });
  };

  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      addSegment(node, node.getStart(sourceFile) + 1, node.end - 1, node);
    } else if (ts.isTemplateExpression(node)) {
      addSegment(node.head, node.head.getStart(sourceFile) + 1, node.head.end - 2, node);
      for (const span of node.templateSpans) {
        const literal = span.literal;
        const suffixLength = ts.isTemplateTail(literal) ? 1 : 2;
        addSegment(literal, literal.getStart(sourceFile) + 1, literal.end - suffixLength, node);
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return segments;
}

function getLineAndColAtOffset(baseLine, baseCol, text, offset) {
  let line = baseLine;
  let col = baseCol;
  for (let i = 0; i < offset; i++) {
    if (text[i] === '\n') {
      line++;
      col = 1;
    } else {
      col++;
    }
  }
  return { line, col };
}

function isCssHexColor(text, matchIndex, digits) {
  const len = digits.length;
  if (len !== 3 && len !== 4 && len !== 6 && len !== 8) return false;

  const fullLen = len + 1;
  const before = text.slice(0, matchIndex);
  const after = text.slice(matchIndex + fullLen);
  const prevChar = matchIndex > 0 ? text[matchIndex - 1] : '';

  if (prevChar && /[/?&=.\w-]/.test(prevChar)) return false;
  if (ISSUE_PREFIX_RE.test(before)) return false;

  const isAllDigits = /^\d+$/.test(digits);
  if (isAllDigits && /\(\s*$/.test(before) && /^\s*\)/.test(after) && !CSS_FUNC_RE.test(before)) {
    return false;
  }

  if (len === 6 || len === 8) return true;

  if (prevChar === '[') return true;

  if (before.trim() === '' && after.trim() === '') return true;

  if (CSS_FUNC_RE.test(before) || CSS_DECL_OR_SHORTHAND_RE.test(before)) return true;

  if (!isAllDigits) return true;

  return false;
}

export function scanContent(rel, content) {
  const counts = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, 0]));
  const violations = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, []]));
  const lines = content.split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    for (const category of Object.keys(LINE_PATTERNS)) {
      const re = new RegExp(LINE_PATTERNS[category].source, 'g');
      let m;
      while ((m = re.exec(line)) !== null) {
        if (EXEMPT[category]?.(rel, line)) continue;
        counts[category]++;
        violations[category].push({
          file: rel,
          line: lineNo,
          col: m.index + 1,
          text: line.trim().slice(0, 160),
        });
      }
    }
  });

  const segments = tokenizeForHex(content, rel);
  for (const seg of segments) {
    const re = new RegExp(HEX_CANDIDATE_RE.source, 'g');
    let m;
    while ((m = re.exec(seg.text)) !== null) {
      const digits = m[1];
      if (!isCssHexColor(seg.text, m.index, digits)) continue;
      const pos = getLineAndColAtOffset(seg.line, seg.col, seg.text, m.index);
      const rawLine = lines[pos.line - 1] ?? '';
      counts.hex++;
      violations.hex.push({
        file: rel,
        line: pos.line,
        col: pos.col,
        text: rawLine.trim().slice(0, 160),
      });
    }
  }

  return { counts, violations };
}

export function scan(rootDir = ROOT) {
  const srcDir = path.join(rootDir, 'src');
  const files = fs
    .readdirSync(srcDir, { recursive: true, withFileTypes: true })
    .filter((ent) => ent.isFile() && (ent.name.endsWith('.ts') || ent.name.endsWith('.tsx')))
    .map((ent) => path.join(ent.parentPath, ent.name));
  const counts = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, 0]));
  const violations = Object.fromEntries(CATEGORY_KEYS.map((k) => [k, []]));

  for (const file of files) {
    const rel = path.relative(rootDir, file).replaceAll(path.sep, '/');
    if (GENERATED.includes(rel)) continue;
    const content = fs.readFileSync(file, 'utf8');
    const res = scanContent(rel, content);
    for (const k of CATEGORY_KEYS) {
      counts[k] += res.counts[k];
      violations[k].push(...res.violations[k]);
    }
  }
  return { counts, violations };
}

function loadBaseline() {
  if (!fs.existsSync(BASELINE_PATH)) return null;
  try {
    const raw = fs.readFileSync(BASELINE_PATH, 'utf8');
    const data = JSON.parse(raw);

    if (data.counts) return data.counts;

    const out = {};
    for (const k of CATEGORY_KEYS) out[k] = Number(data[k] ?? 0);
    return out;
  } catch {
    return null;
  }
}

function writeBaseline(counts) {
  const payload = {
    bareRounded: counts.bareRounded,
    oklch: counts.oklch,
    tailwind: counts.tailwind,
    jsonStringify: counts.jsonStringify,
    hex: counts.hex,
    generatedAt: new Date().toISOString(),
    note: 'auto-generated by scripts/check-tokens.mjs — do not edit manually; baseline for token guard',
  };
  fs.writeFileSync(BASELINE_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
}

function main() {
  const { counts, violations } = scan();
  const baseline = loadBaseline();

  console.log('[check:tokens] current counts:');
  console.log(`  bareRounded (bare "rounded"): ${counts.bareRounded}`);
  console.log(`  oklch (oklch( literals): ${counts.oklch}`);
  console.log(`  tailwind (default scales): ${counts.tailwind}`);
  console.log(`  jsonStringify (JSX JSON.stringify): ${counts.jsonStringify}`);
  console.log(`  hex (raw hex colors): ${counts.hex}`);

  if (!baseline) {
    writeBaseline(counts);
    console.log(`[check:tokens] baseline not found — created ${path.relative(ROOT, BASELINE_PATH)}`);
    console.log('[check:tokens] PASS (baseline initialized)');
    process.exit(0);
  }

  console.log('[check:tokens] baseline counts:');
  console.log(`  bareRounded: ${baseline.bareRounded}`);
  console.log(`  oklch: ${baseline.oklch}`);
  console.log(`  tailwind: ${baseline.tailwind}`);
  console.log(`  jsonStringify: ${baseline.jsonStringify}`);
  console.log(`  hex: ${baseline.hex}`);

  const increased = [];
  for (const k of CATEGORY_KEYS) {
    if (counts[k] > baseline[k]) increased.push(k);
  }

  if (increased.length === 0) {
    console.log('[check:tokens] PASS — no category increased over baseline');
    process.exit(0);
  }

  console.error('[check:tokens] FAIL — token debt increased:');
  for (const k of increased) {
    console.error(`  ${k}: baseline ${baseline[k]} → current ${counts[k]} (+${counts[k] - baseline[k]})`);
  }
  console.error('');
  for (const k of increased) {
    console.error(`--- ${k} violations (${violations[k].length} total, showing file:line) ---`);
    for (const v of violations[k]) {
      console.error(`${v.file}:${v.line}:${v.col}: ${v.text}`);
    }
    console.error('');
  }
  console.error('[check:tokens] fix: remove new violations or update baseline intentionally with: node scripts/check-tokens.mjs --update-baseline');

  if (process.argv.includes('--update-baseline') || process.argv.includes('--write')) {
    writeBaseline(counts);
    console.log('[check:tokens] baseline updated');
    process.exit(0);
  }
  process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main();
}
