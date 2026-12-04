---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0138-dead-key-detection-models-real-i18next-reads.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: a34c7de08eea53e8b62d10aa24adb66f2301e8541e741ed80343c5aab11ba42b
---

# Frontend ADR-0138: Dead-key detection models real i18next reads

## Context

src/i18n/dead-keys.test.ts defines what it means for a locale key to be wired.

## Decision

Count literal paths, plural bases, dynamic template prefixes, and whole-object parent reads as wired, while stripping comments from the source corpus.

## Consequences

The guard finds genuinely unused copy without letting comments, plural suffixes, dynamic prefixes, or returnObjects reads create false positives.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `src/i18n/dead-keys.test.ts:1`, `src/i18n/dead-keys.test.ts:2`, `src/i18n/dead-keys.test.ts:3`, `src/i18n/dead-keys.test.ts:4`, `src/i18n/dead-keys.test.ts:5`, `src/i18n/dead-keys.test.ts:6`, `src/i18n/dead-keys.test.ts:8`, `src/i18n/dead-keys.test.ts:9`, `src/i18n/dead-keys.test.ts:10`, `src/i18n/dead-keys.test.ts:11`, `src/i18n/dead-keys.test.ts:12`, `src/i18n/dead-keys.test.ts:13`, `src/i18n/dead-keys.test.ts:14`, `src/i18n/dead-keys.test.ts:15`, `src/i18n/dead-keys.test.ts:17`, `src/i18n/dead-keys.test.ts:18`

```text
// Guards against DEAD locale keys — a key defined in the book that no code
// reads. i18next hands back the key itself when a key is missing, so a dead
// key does not crash: it renders the raw key path on the screen. Nothing else
// in the repo can see that, so without this suite a retired screen's copy
// (and its key name — the whole book ships statically) stays in the bundle
// forever.
// A key counts as WIRED when the code reads it:
//   ① its full path appears literally in a source file (JSX props like
//      `titleKey="models.title"`, lookup tables, fallbacks);
//   ② its i18next plural BASE appears (a key called `audit.count` ships as
//      `audit.count_one` / `audit.count_other`);
//   ③ a dynamic template's literal prefix covers it (`t(\`calculator.tier.${t}\`)`);
//   ④ the code reads its PARENT as a whole object (`t('legal.privacy', {
//      returnObjects: true })` reads every leaf under legal.privacy).
// Comments are stripped before the corpus is built: a key named in a comment
// is not a wired key.
```
