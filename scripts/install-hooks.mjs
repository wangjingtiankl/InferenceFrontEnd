#!/usr/bin/env node



import { execFileSync } from 'node:child_process';
try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  console.log('[prepare] core.hooksPath=.githooks');
} catch {

}
