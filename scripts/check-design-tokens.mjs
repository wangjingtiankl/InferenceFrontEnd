#!/usr/bin/env node
// DESIGN.md ↔ src/index.css 的镜像闸门。
//
// 背景：DESIGN.md 的 token 块自称「restates src/index.css」，但 check:tokens 只扫
// src/**/*.ts(x) —— CSS 与文档都不在射程内。于是 2026-10-24 之前的 AA 对比度改版
// 把 --enterprise-subtle / --enterprise-dim / --enterprise-indigo 换了值，DESIGN.md
// 的块没跟上（三个值各自漂了），`pnpm verify` 一路绿灯 —— 没有闸门能看见文档漂移。
//
// 口径（单向）：**DESIGN.md 里的每个镜像 token，必须在 index.css 里存在同值的声明。**
// 反向不查 —— 块是精选镜像，不必复制 index.css 的全部 94 个 token（shadcn 别名、
// 动效档位、闭环路私有 token 都不镜像）。
//
// 作用域：只查 `colors:` 块（企业色阶）与 `rounded:` 块里那四个具名半径。
// typography/spacing 的值不是 CSS 变量的一对一镜像（是 Tailwind 刻度与字体栈），
// 硬映射只会造出假失败，所以不查。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DESIGN_PATH = path.join(ROOT, 'DESIGN.md');
const CSS_PATH = path.join(ROOT, 'src', 'index.css');

/**
 * `rounded:` 块里的具名半径 → index.css 的变量名。Tailwind 默认刻度
 * （sm/md/lg/xl）与 `pill`（9999px = rounded-full）没有 CSS 变量，不进这张表。
 */
const RADIUS_VARS = {
  control: '--radius-control',
  card: '--radius-card',
  row: '--radius-row',
  DEFAULT: '--radius',
};

/**
 * 块的键 → index.css 的变量名。默认 `--${key}`；找不到时按「首段相同 + 末段相同」回退
 * （`enterprise-raised` → `--enterprise-surface-raised` —— 这个块是 Tailwind 工具名的一面，
 * 工具名与 CSS 变量名不同名的地方就在这儿）。
 */
function candidateVars(cssVars, key, explicit) {
  const exact = explicit || `--${key}`;
  if (cssVars.has(exact)) return [exact];
  if (explicit) return [];
  const parts = key.split('-');
  const first = parts[0];
  const last = parts[parts.length - 1];
  return [...cssVars.keys()]
    .filter((name) => name.startsWith(`--${first}`) && name.endsWith(`-${last}`))
    .sort();
}

/** 归一化一个色值，让 hex / RGB 三元组 / oklch 能互相比较。 */
function canon(raw) {
  const s = raw.trim().replace(/\s+/g, ' ');
  const hex3 = s.match(/^#([0-9a-fA-F]{3})$/);
  if (hex3) {
    const [r, g, b] = hex3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const hex6 = s.match(/^#([0-9a-fA-F]{6})$/);
  if (hex6) return `#${hex6[1].toLowerCase()}`;
  const triplet = s.match(/^(\d{1,3}) (\d{1,3}) (\d{1,3})$/);
  if (triplet) {
    const [, r, g, b] = triplet;
    return `#${[r, g, b].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
  }
  const fn = s.match(/^([a-z-]+)\((.*)\)$/);
  if (fn) return `${fn[1]}(${fn[2].trim().replace(/\s+/g, ' ')})`;
  return s.toLowerCase();
}

/** 解析 index.css 的全部 `--x: value` 声明 → Map<var, values[]>。 */
function parseCss(css) {
  const vars = new Map();
  for (const m of css.matchAll(/(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g)) {
    const name = m[1];
    const value = m[2].trim();
    if (!vars.has(name)) vars.set(name, []);
    vars.get(name).push(value);
  }
  return vars;
}

/**
 * 解析 DESIGN.md 的 YAML 块 → { section: { key: value } }。
 * 顶层键（无缩进）开启一节，节内两空格缩进的 `key: value` 是条目。
 */
function parseDesign(md) {
  const sections = {};
  let section = null;
  for (const line of md.split(/\r?\n/)) {
    const top = line.match(/^([A-Za-z][A-Za-z0-9-]*):\s*(.*)$/);
    if (top) {
      section = top[1];
      sections[section] = sections[section] || {};
      continue;
    }
    const entry = line.match(/^\s{2}([A-Za-z][A-Za-z0-9-]*):\s*"([^"]*)"\s*$/);
    if (entry && section) {
      sections[section][entry[1]] = entry[2];
    }
  }
  return sections;
}

/** 展开 `var(--x)` 间接引用，返回该变量在 CSS 里能落到的所有字面值。 */
function resolveValues(cssVars, name, depth = 0) {
  if (depth > 6) return [];
  const out = [];
  for (const raw of cssVars.get(name) || []) {
    const indirect = raw.match(/^var\((--[a-zA-Z0-9-]+)\)$/);
    if (indirect) {
      out.push(...resolveValues(cssVars, indirect[1], depth + 1));
    } else {
      out.push(raw);
    }
  }
  return out;
}

function main() {
  const md = fs.readFileSync(DESIGN_PATH, 'utf8');
  const css = fs.readFileSync(CSS_PATH, 'utf8');
  const cssVars = parseCss(css);
  const sections = parseDesign(md);

  /** @type {{section:string,key:string,doc:string,css:string,reason:string}[]} */
  const drift = [];
  let checked = 0;

  const check = (section, key, docValue, explicitVar) => {
    checked++;
    const names = candidateVars(cssVars, key, explicitVar);
    if (names.length === 0) {
      drift.push({ section, key, doc: docValue, css: '(no such variable)', reason: 'the CSS variable no longer exists' });
      return;
    }
    const resolved = names.flatMap((n) => resolveValues(cssVars, n));
    const wanted = canon(docValue);
    if (!resolved.some((v) => canon(v) === wanted)) {
      drift.push({
        section,
        key,
        doc: docValue,
        css: resolved.length ? [...new Set(resolved)].join(' | ') : '(unresolved)',
        reason: 'the mirrored value does not match any declaration',
      });
    }
  };

  for (const [key, value] of Object.entries(sections.colors || {})) {
    check('colors', key, value, undefined);
  }
  for (const [key, varName] of Object.entries(RADIUS_VARS)) {
    const value = (sections.rounded || {})[key];
    if (value !== undefined) check('rounded', key, value, varName);
  }

  console.log(`[check:design-tokens] mirrored tokens checked: ${checked}`);
  console.log(`  colors: ${Object.keys(sections.colors || {}).length}`);
  console.log(`  rounded (named): ${Object.keys(RADIUS_VARS).length}`);

  if (drift.length === 0) {
    console.log('[check:design-tokens] PASS — DESIGN.md mirrors src/index.css');
    process.exit(0);
  }

  console.error(`[check:design-tokens] FAIL — ${drift.length} token(s) drifted from src/index.css:`);
  for (const d of drift) {
    console.error(`  ${d.section}.${d.key}: DESIGN.md="${d.doc}"  css="${d.css}"  — ${d.reason}`);
  }
  console.error('');
  console.error('[check:design-tokens] fix: change src/index.css, then mirror the block in DESIGN.md.');
  process.exit(1);
}

main();
