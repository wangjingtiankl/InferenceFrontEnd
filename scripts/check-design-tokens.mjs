#!/usr/bin/env node














import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DESIGN_PATH = path.join(ROOT, 'DESIGN.md');
const CSS_PATH = path.join(ROOT, 'src', 'index.css');


const RADIUS_VARS = {
  control: '--radius-control',
  card: '--radius-card',
  row: '--radius-row',
  DEFAULT: '--radius',
};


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
