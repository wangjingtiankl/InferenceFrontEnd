#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const BASELINE_PATH = path.join(ROOT, '.token-baseline.json');

// Category keys match baseline file
const CATEGORY_KEYS = ['bareRounded', 'oklch', 'tailwind', 'jsonStringify', 'hex'];

/**
 * Generated files are not hand-edited source — the backend spec owns them
 * (`pnpm sync:openapi`). The linter already ignores them (.oxlintrc.json
 * ignorePatterns); the token guard must not score them either, or a backend
 * spec bump reads as console debt.
 */
const GENERATED = ['src/types/openapi.d.ts'];

const LINE_PATTERNS = {
  bareRounded: /\brounded(?![-\w[])/g,
  oklch: /oklch\(/g,
  tailwind: /\b(zinc|emerald|amber|red|blue|slate|gray)-(50|100|200|300|400|500|600|700|800|900|950)\b/g,
  jsonStringify: /JSON\.stringify/g,
};

const HEX_CANDIDATE_RE = /#([0-9a-fA-F]{3,8})(?![\w-])/g;
const SELECTOR_CALL_RE = /\b(?:querySelector|querySelectorAll|closest|matches|getElementById)\s*\(\s*$/;
const ISSUE_PREFIX_RE = /(?:^|[\s([{"'`])(?:gh|issue|pr|bug|ticket|no\.?|version|ver\.?|v|版本|第)\s*$/i;
const CSS_FUNC_RE = /\b(?:linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient|drop-shadow|box-shadow|text-shadow|color-mix|var|light-dark)\s*\([^)]*$/i;
const CSS_DECL_OR_SHORTHAND_RE = /(?:(?:color|background|background-color|border|border-color|border-top|border-right|border-bottom|border-left|outline|fill|stroke|stop-color|box-shadow|text-shadow|caret-color|accent-color)\s*:\s*[^;]*$|(?:\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|deg|turn)\s+|\b(?:solid|dashed|dotted|double|groove|ridge|inset|outset|none|transparent|from|to|via)\s+))$/i;

/**
 * Per-category exemptions — a hit on such a line is legal for that category.
 * `jsonStringify` only counts raw JSON in JSX; a payload/localStorage/pretty-print
 * use is not a violation.
 */
const EXEMPT = {
  jsonStringify: (rel, line) =>
    // canonical viewer itself
    rel === 'src/components/JsonViewer.tsx' ||
    // shared pure formatting helper (formatJsonPretty)
    rel === 'src/lib/format.ts' ||
    // api payload serialization: body: JSON.stringify(...)
    (line.includes('body:') && line.includes('JSON.stringify')) ||
    // localStorage persistence
    (line.includes('localStorage') && line.includes('JSON.stringify')),
};

/**
 * Extract non-comment string/template/code segments from TS/TSX source while
 * preserving exact 1-based line and column positions.
 */
function tokenizeForHex(content) {
  const segments = [];
  const len = content.length;
  let i = 0;
  let line = 1;
  let col = 1;

  const advance = (count = 1) => {
    for (let k = 0; k < count && i < len; k++) {
      if (content[i] === '\n') {
        line++;
        col = 1;
      } else {
        col++;
      }
      i++;
    }
  };

  while (i < len) {
    const ch = content[i];
    const next = content[i + 1];

    // Single-line comment — skip completely
    if (ch === '/' && next === '/') {
      while (i < len && content[i] !== '\n') advance();
      continue;
    }

    // Block comment — skip completely
    if (ch === '/' && next === '*') {
      advance(2);
      while (i < len && !(content[i] === '*' && content[i + 1] === '/')) advance();
      if (i < len) advance(2);
      continue;
    }

    // Ignore English apostrophes in JSX text like Don't / it's
    if (ch === "'" && i > 0 && /[a-zA-Z]/.test(content[i - 1]) && /[a-zA-Z]/.test(content[i + 1] ?? '')) {
      advance();
      continue;
    }

    // String or template literal
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      const openIndex = i;
      const startLine = line;
      const startCol = col;
      advance(); // consume opening quote
      const valueStart = i;
      const valueStartLine = line;
      const valueStartCol = col;

      if (quote === '`') {
        // Template literal: emit each literal chunk, letting ${...} expressions be scanned normally
        let chunkStart = i;
        let chunkLine = line;
        let chunkCol = col;
        while (i < len) {
          if (content[i] === '\\') {
            advance(2);
            continue;
          }
          if (content[i] === '$' && content[i + 1] === '{') {
            segments.push({
              kind: 'string',
              quote,
              text: content.slice(chunkStart, i),
              line: chunkLine,
              col: chunkCol,
              openIndex,
              startLine,
              startCol,
            });
            advance(2);
            let depth = 1;
            const exprStart = i;
            const exprLine = line;
            const exprCol = col;
            while (i < len && depth > 0) {
              const ec = content[i];
              const en = content[i + 1];
              if (ec === '/' && en === '/') {
                while (i < len && content[i] !== '\n') advance();
              } else if (ec === '/' && en === '*') {
                advance(2);
                while (i < len && !(content[i] === '*' && content[i + 1] === '/')) advance();
                if (i < len) advance(2);
              } else if (ec === "'" || ec === '"' || ec === '`') {
                const sq = ec;
                advance();
                while (i < len && content[i] !== sq) {
                  if (content[i] === '\\') advance(2);
                  else advance();
                }
                if (i < len) advance();
              } else {
                if (ec === '{') depth++;
                else if (ec === '}') depth--;
                if (depth > 0) advance();
              }
            }
            const exprSlice = content.slice(exprStart, i);
            if (exprSlice) {
              for (const sub of tokenizeForHex(exprSlice)) {
                segments.push({
                  ...sub,
                  line: sub.line === 1 ? exprLine : exprLine + sub.line - 1,
                  col: sub.line === 1 ? exprCol + sub.col - 1 : sub.col,
                  openIndex: exprStart + sub.openIndex,
                });
              }
            }
            if (i < len && content[i] === '}') advance();
            chunkStart = i;
            chunkLine = line;
            chunkCol = col;
            continue;
          }
          if (content[i] === '`') {
            segments.push({
              kind: 'string',
              quote,
              text: content.slice(chunkStart, i),
              line: chunkLine,
              col: chunkCol,
              openIndex,
              startLine,
              startCol,
            });
            advance();
            break;
          }
          advance();
        }
        continue;
      }

      // Single or double quoted string
      while (i < len && content[i] !== quote && content[i] !== '\n') {
        if (content[i] === '\\') {
          advance(2);
          continue;
        }
        advance();
      }
      segments.push({
        kind: 'string',
        quote,
        text: content.slice(valueStart, i),
        line: valueStartLine,
        col: valueStartCol,
        openIndex,
        startLine,
        startCol,
      });
      if (i < len && content[i] === quote) advance();
      continue;
    }

    advance();
  }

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

function isCssHexColor(seg, matchIndex, digits, sourceBeforeQuote) {
  const len = digits.length;
  if (len !== 3 && len !== 4 && len !== 6 && len !== 8) return false;

  const fullLen = len + 1;
  const before = seg.text.slice(0, matchIndex);
  const after = seg.text.slice(matchIndex + fullLen);
  const prevChar = matchIndex > 0 ? seg.text[matchIndex - 1] : '';

  // Exclude URL hash fragments like '/docs#199' or 'index.html#000'
  if (prevChar && /[/?&=.\w-]/.test(prevChar)) return false;

  // Exclude DOM selector queries like querySelector('#123')
  if (before.trim() === '' && SELECTOR_CALL_RE.test(sourceBeforeQuote)) return false;

  // Exclude explicit issue/PR/version references like 'gh #199', 'issue #404'
  if (ISSUE_PREFIX_RE.test(before)) return false;

  // Exclude parenthesized numeric issue references like '(#198)' when not in a CSS function
  const isAllDigits = /^\d+$/.test(digits);
  if (isAllDigits && /\(\s*$/.test(before) && /^\s*\)/.test(after) && !CSS_FUNC_RE.test(before)) {
    return false;
  }

  // 6-digit and 8-digit hex codes are always colors once non-color contexts above are excluded
  if (len === 6 || len === 8) return true;

  // 3-digit / 4-digit hex:
  // 1) Tailwind arbitrary value bracket: bg-[#000], text-[#123]/80
  if (prevChar === '[') return true;

  // 2) Standalone hex string literal: '#000', "#fff", `#123`
  if (before.trim() === '' && after.trim() === '') return true;

  // 3) CSS function or declaration/shorthand context:
  //    'linear-gradient(#fff, #000)', '1px solid #000', 'color: #000', 'var(--bg, #000)'
  if (CSS_FUNC_RE.test(before) || CSS_DECL_OR_SHORTHAND_RE.test(before)) return true;

  // 4) Non-numeric 3/4-digit hex (contains a-f/A-F) in CSS-like separators (e.g. '#fff, #abc')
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

  // Context-aware hex detection on non-comment string/template literals
  const segments = tokenizeForHex(content);
  for (const seg of segments) {
    const lineStartIdx = content.lastIndexOf('\n', Math.max(0, seg.openIndex - 1)) + 1;
    const sourceBeforeQuote = content.slice(lineStartIdx, seg.openIndex);
    const re = new RegExp(HEX_CANDIDATE_RE.source, 'g');
    let m;
    while ((m = re.exec(seg.text)) !== null) {
      const digits = m[1];
      if (!isCssHexColor(seg, m.index, digits, sourceBeforeQuote)) continue;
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
    // support both flat and nested formats
    if (data.counts) return data.counts;
    // filter to known keys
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
  // allow explicit baseline update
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
