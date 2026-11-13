// Mock mode — is the in-process mock backend serving this build?
//
// Injected by vite.config.ts define — true when VITE_MOCK is on AND this is
// not a test run (vitest loads .env as well, and VITE_MOCK=true is the local
// default, so the flag is forced off there).
//
// Why the console needs to know: the mock is mounted BEFORE the dev proxy
// (mock/server.ts), so with it on, /api/* never reaches a real backend. The
// only sign of that was a line in the dev-server log — easy to miss, and the
// consequence ("why doesn't my backend change show up?") is expensive. The
// console chrome says so out loud.
//
// The flag is also the honest answer to "is this the real thing?" — a
// developer looking at a screenshot of the console can tell from the strip
// whether the data came from the platform or from the mock.
declare const __MOCK_MODE__: boolean | undefined

export const MOCK_MODE = typeof __MOCK_MODE__ === 'boolean' ? __MOCK_MODE__ : false
