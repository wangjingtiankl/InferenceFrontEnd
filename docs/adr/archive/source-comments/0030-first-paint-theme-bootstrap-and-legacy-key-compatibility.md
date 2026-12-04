---
doc-type: archive
status: point-in-time
archived-from: docs/adr/0030-first-paint-theme-bootstrap-and-legacy-key-compatibility.md
source-status: accepted
source-date: 2026-11-28
source-body-sha256: 75036813eea7435c876366d1c3edade7726409f5905728b6dd31411bd3b916fa
---

# Frontend ADR-0030: First-paint theme bootstrap and legacy key compatibility

## Context

Theme must be set before first paint, the public script cannot import the registry, and legacy theme data may remain.

## Decision

Load /theme-init.js as a classic head script, duplicate the registry key literally, and honor the legacy key until in-app migration.

## Consequences

Key changes require updating this standalone script; inlining would violate the current CSP.

## Source comments

Line numbers and verbatim comments refer to the pre-cleanup tree at

`005d5f7ae46e25cffee9bc90bdc0f65b28ff82e5`.

### `en/index.html:33`

```text
<!-- 20 暗色启动脚本：读 localStorage theme/matchMedia，在首绘前同步设置 html.dark/light + colorScheme，无闪烁。外链到 /theme-init.js（public/）以满足 CSP script-src 'self'；经典脚本仍在 head 顶部阻塞首绘，语义不变。 -->
```

### `index.html:30`

```text
<!-- 20 暗色启动脚本：读 localStorage theme/matchMedia，在首绘前同步设置 html.dark/light + colorScheme，无闪烁。外链到 /theme-init.js（public/）以满足 CSP script-src 'self'；经典脚本仍在 head 顶部阻塞首绘，语义不变。 -->
```

### `public/theme-init.js:3`, `public/theme-init.js:4`, `public/theme-init.js:5`

```text
// 'togence:theme' is the registry key (src/lib/storageKeys.ts — duplicated
// here because this file can't import); 'theme' is the pre-namespace legacy
// key, still honored until the in-app migration runs.
```
