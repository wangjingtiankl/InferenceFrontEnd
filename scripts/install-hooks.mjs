#!/usr/bin/env node
// Enable .githooks as the hooks path on install (runs as the `prepare` script).
// No-op where git or a checkout is absent — e.g. the Docker build context,
// which doesn't copy .git and whose node:22-alpine image ships no git binary.
import { execFileSync } from 'node:child_process';
try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  console.log('[prepare] core.hooksPath=.githooks');
} catch {
  // not a git checkout (or no git binary) — nothing to enable
}
