import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const release = readFileSync(new URL('./release-console.mjs', import.meta.url), 'utf8')
const dockerfile = readFileSync(new URL('../Dockerfile', import.meta.url), 'utf8')
const viteConfig = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')

describe('release console regressions', () => {
  it('uses a shell for pnpm on Windows so .cmd shims resolve', () => {
    assert.match(
      release,
      /const PNPM_SHELL = process\.platform === 'win32'/,
      'Release failed on Windows with ENOENT; keep PNPM_SHELL and pass { shell: PNPM_SHELL } to both pnpm verify and pnpm build.',
    )
    assert.match(release, /must\('pnpm', \['verify'\], \{ shell: PNPM_SHELL \}\)/)
    assert.match(release, /must\('pnpm', \['build'\], \{ env: buildEnv, shell: PNPM_SHELL \}\)/)
  })

  it('clears old console assets before copying the new build', () => {
    const cleanup = release.indexOf('RUN rm -rf /console/*')
    const copy = release.indexOf('COPY dist/ /console/', cleanup + 1)
    assert.ok(
      cleanup >= 0 && copy > cleanup,
      'Layered images retained stale hashed assets; keep RUN rm -rf /console/* immediately before COPY dist/ /console/.',
    )
  })

  it('restarts only caddy during cutover', () => {
    assert.match(
      release,
      /docker compose up -d --no-deps caddy/,
      'Cutover must not rebuild dependencies; keep docker compose up -d --no-deps caddy.',
    )
    assert.doesNotMatch(release, /docker compose up -d(?! --no-deps caddy)/)
  })

  it('keeps the release dry run as the default', () => {
    assert.match(release, /apply: false/)
    assert.match(release, /if \(!APPLY\) \{/)
  })

  it('never publishes source maps in the release bundle', () => {
    assert.match(
      viteConfig,
      /sourcemap:\s*false/,
      'vite.config.ts must set build.sourcemap to false so the dist/ copied into the public Caddy image contains no .js.map files.',
    )
    assert.doesNotMatch(
      viteConfig,
      /sourcemap:\s*(true|'hidden')/,
      'build.sourcemap must not be true or hidden again; hidden still emits .map files into dist/.',
    )
    assert.match(
      release,
      /endsWith\('\.map'\)/,
      'release-console.mjs must fail closed when dist/ contains .map files instead of packaging them into the public image.',
    )
  })

  it('copies pnpm build policy before installation in the builder', () => {
    const policyCopy = dockerfile.indexOf('COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./')
    const install = dockerfile.indexOf('RUN corepack enable && pnpm install --frozen-lockfile')
    assert.ok(policyCopy >= 0, 'Dockerfile must copy pnpm-workspace.yaml with the manifests before pnpm install.')
    assert.ok(install > policyCopy, 'pnpm install must run after pnpm-workspace.yaml is copied so allowBuilds is present.')
  })
})
