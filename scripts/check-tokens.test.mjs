import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scanContent } from './check-tokens.mjs';

describe('check-tokens hex detection (#83)', () => {
  it('detects bare and literal three-digit numeric CSS colors like #000', () => {
    const sample = [
      `const a = '#000'`,
      `const b = "#123"`,
      `const c = 'bg-[#000] text-[#333]/80'`,
      `const d = 'linear-gradient(#fff, #000)'`,
      `const e = '1px solid #000'`,
      `const f = 'color: #111; background: #222'`,
      `const g = '0 2px 4px #0008'`,
      `const h = 'var(--fg, #000)'`,
    ].join('\n');

    const { counts } = scanContent('src/example.tsx', sample);
    // a(1) + b(1) + c(2) + d(2) + e(1) + f(2) + g(1) + h(1) = 11
    assert.equal(counts.hex, 11);
  });

  it('ignores issue references, comments, URL fragments, and DOM selectors', () => {
    const sample = [
      `// gh #199 and (#198) and #000 in comment`,
      `/* block comment #000 (#198) gh #199 */`,
      `it('fixes gh #199 and (#198)', () => {})`,
      `const note = 'see issue #404 or (#200)'`,
      `const sel1 = '#adapter-base'`,
      `const sel2 = '#123-row'`,
      `const el = document.querySelector('#123')`,
      `const href = '/docs#199'`,
    ].join('\n');

    const { counts, violations } = scanContent('src/example.test.tsx', sample);
    assert.equal(counts.hex, 0, JSON.stringify(violations.hex));
  });

  it('detects 6-digit and 8-digit hex colors in template strings', () => {
    const sample = 'const bg = `linear-gradient(#1a2b3c, ${x ? "#000" : "#ff00ff80"})`';
    const { counts } = scanContent('src/example.tsx', sample);
    assert.equal(counts.hex, 3);
  });
});

describe('check-tokens jsonStringify exemption (#87)', () => {
  it('exempts shared pure formatter in src/lib/format.ts', () => {
    const sample = `export function formatJsonPretty(v: unknown) { return JSON.stringify(v, null, 2) }`;
    const { counts } = scanContent('src/lib/format.ts', sample);
    assert.equal(counts.jsonStringify, 0);
  });

  it('does not rely on a Playground.tsx-specific setOutput exemption', () => {
    const sample = `setOutput(JSON.stringify(j, null, 2))`;
    const { counts } = scanContent('src/pages/Playground.tsx', sample);
    assert.equal(counts.jsonStringify, 1);
  });
});
