import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compareBaseline,
  extractComments,
  extractDelimitedComments,
  extractLineComments,
  extractMarkupComments,
  extractScriptComments,
  isInScope,
} from './check-comments.mjs';

test('scope includes first-party code but excludes generated and dependency output', () => {
  assert.equal(isInScope('src/new-file.ts'), true);
  assert.equal(isInScope('mock/handlers/new.ts'), true);
  assert.equal(isInScope('src/types/openapi.d.ts'), false);
  assert.equal(isInScope('src/lib/publicRateCard.generated.ts'), false);
  assert.equal(isInScope('node_modules/example/index.js'), false);
  assert.equal(isInScope('dist/assets/main.js'), false);
  assert.equal(isInScope('README.md'), false);
});

test('script comments ignore literals and JSX text but include empty blocks and JSX expressions', () => {
  const source = String.raw`// top
const regex = /\/\/x/;
const string = "// no";
const template = `+"`// no`"+`;
function empty() { /* block */ }
const options = { credentials: 'omit', /* property */ }
const view = <div>{/* jsx */}<span>// text</span></div>;
// tail
`;
  assert.deepEqual(extractScriptComments('sample.tsx', source).map((comment) => comment.text), [
    '// top',
    '/* block */',
    '/* property */',
    '/* jsx */',
    '// tail',
  ]);
});

test('script comments inside template expressions remain visible', () => {
  const source = 'const value = `before ${/* expression */ 1} // text`; // tail\n';
  assert.deepEqual(extractScriptComments('sample.ts', source).map((comment) => comment.text), [
    '/* expression */',
    '// tail',
  ]);
});

test('script comments after comma tokens inside syntax lists remain visible', () => {
  const source = 'const options = {\n  credentials: `omit`, // isolation\n  mode: "cors",\n};\n';
  assert.deepEqual(extractScriptComments('sample.ts', source).map((comment) => comment.text), ['// isolation']);
});

test('scanner supplements do not split documentation containing URL and template markers', () => {
  const source = '/** Documentation mentions `https://example.test` and `//host/path`. */\nconst value = 1\n';
  assert.deepEqual(extractScriptComments('sample.ts', source).map((comment) => comment.text), [source.split('\n')[0]]);
});

test('CSS and HTML comments ignore quoted marker text', () => {
  assert.deepEqual(
    extractDelimitedComments('sample.css', 'a { content: "/* no */"; } /* yes */', '/*', '*/').map((comment) => comment.text),
    ['/* yes */'],
  );
  assert.deepEqual(
    extractDelimitedComments('sample.html', '<p title="<!-- no -->"><!-- yes --></p>', '<!--', '-->').map((comment) => comment.text),
    ['<!-- yes -->'],
  );
});

test('markup extracts embedded style and script comments at document offsets', () => {
  const source = '<style>/* css */</style><script>// script\nconst value = 1;</script>\n';
  const comments = extractMarkupComments('sample.html', source);
  assert.deepEqual(comments.map((comment) => comment.text), ['/* css */', '// script']);
  assert.equal(source.slice(comments[0].start, comments[0].end), '/* css */');
  assert.equal(comments[1].line, 1);
});

test('markup scanning ignores apostrophes, attributes, and raw-text lookalikes', () => {
  const source = `<p>don't</p><div title="<!-- no -->"><!-- <script>// hidden</script> --><!-- yes --><script>const marker = "<!-- no -->"; // script\n</script><style>/* css */</style></div>`
  assert.deepEqual(extractMarkupComments('sample.html', source).map((comment) => comment.text), [
    '<!-- <script>// hidden</script> -->',
    '<!-- yes -->',
    '// script',
    '/* css */',
  ])
})

test('line comments respect YAML fragments and quoted markers', () => {
  const source = 'url: https://example.test/#fragment\n# full\nvalue: "quoted # marker" # inline\n';
  assert.deepEqual(extractLineComments('sample.yaml', source, '#').map((comment) => comment.text), [
    '# full',
    '# inline',
  ]);
});

test('directive exemptions are narrow', () => {
  const source = [
    '#!/usr/bin/env node',
    '/// <reference types="node" />',
    '// @ts-expect-error intentional',
    '// oxlint-disable-next-line react/refs -- reason',
    '/* c8 ignore next 3 */',
    '// type semantics are documented elsewhere',
    '// Reference rows are visible below',
    '// oxlint flags this pattern in CI',
    '// prettier formats this file on save',
    'const value = 1;',
  ].join('\n');
  assert.deepEqual(extractScriptComments('sample.ts', source).filter((comment) => comment.directive).map((comment) => comment.text), [
    '/// <reference types="node" />',
    '// @ts-expect-error intentional',
    '// oxlint-disable-next-line react/refs -- reason',
    '/* c8 ignore next 3 */',
  ]);
  assert.equal(extractComments('Dockerfile', '#!/bin/sh\n# syntax=docker/dockerfile:1\n').filter((comment) => comment.directive).length, 2);
});

test('full-line estimates do not count inline comments that leave code behind', () => {
  const source = '/* inline */ const value = 1;\n/* full */\n/* multi\nline */\n';
  assert.deepEqual(extractScriptComments('sample.ts', source).map((comment) => comment.fullLines), [0, 1, 2]);
});

test('baseline allows deletion but rejects new comments and excess duplicates', () => {
  const original = extractScriptComments('sample.ts', '// known\nconst value = 1;\n');
  const baseline = { files: { 'sample.ts': [original[0].hash] } };
  assert.deepEqual(compareBaseline([], baseline), []);
  assert.deepEqual(compareBaseline(original, baseline), []);
  const added = extractScriptComments('sample.ts', '// known\n// new\nconst value = 1;\n');
  assert.deepEqual(compareBaseline(added, baseline), [{ file: 'sample.ts', hash: added[1].hash }]);
  const duplicate = extractScriptComments('sample.ts', '// known\n// known\n');
  assert.deepEqual(compareBaseline(duplicate, baseline), [{ file: 'sample.ts', hash: duplicate[1].hash }]);
});
