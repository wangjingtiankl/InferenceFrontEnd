// Remotion post-production: turn demo/out/recording.webm + timeline.json into
//   <repo>/public/media/demo.zh.mp4 and demo.en.mp4
//
//   node scripts/render.mjs [--crf 26]
//
// Stages:
// 1. ffmpeg: trim the blank head (TRIM_MS, keeps step mapping trivial) and
//    transcode the Playwright webm to a CFR-30 h264 intermediate so
//    OffthreadVideo seeks deterministically; measure exact duration for the
//    composition length (Playwright webms carry unreliable duration headers).
// 2. bundle() the Remotion project once, then renderMedia() twice (zh/en) with
//    the same footage but per-language subtitles/intro/outro.
// 3. Copy both masters to the main app's public/media/ (committed by the user).
//
// Standalone command — `demo:render` (pipeline.mjs) runs record.mjs first.

import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundle } from '@remotion/bundler'
import { renderMedia, selectComposition } from '@remotion/renderer'
import ffmpegPath from 'ffmpeg-static'

// Keep in sync with src/schema.ts (plain .mjs cannot import the TS module).
const FPS = 30
const TRIM_MS = 600

const DEMO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = path.resolve(DEMO_DIR, '..')
const OUT_DIR = path.join(DEMO_DIR, 'out')
const PUBLIC_DIR = path.join(DEMO_DIR, 'public')
const MEDIA_OUT_DIR = path.join(ROOT, 'public', 'media')
const CRF = Number(process.argv.find((a) => a === '--crf') ? process.argv[process.argv.indexOf('--crf') + 1] : 21)

const langs = ['zh', 'en']

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    p.stderr.on('data', (d) => {
      stderr = (stderr + String(d)).slice(-4000)
    })
    p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${args.join(' ')} failed:\n${stderr}`))))
  })
}

/** Duration of a media file in ms, via ffmpeg decode (no ffprobe dependency). */
function probeDurationMs(file) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-i', file, '-f', 'null', '-'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
    let out = ''
    p.stderr.on('data', (d) => {
      out += String(d)
    })
    p.on('exit', () => {
      const m = [...out.matchAll(/time=(\d+):(\d+):(\d+\.\d+)/g)].pop()
      if (!m) return reject(new Error(`could not parse duration of ${file}`))
      const ms = (+m[1] * 3600 + +m[2] * 60 + +m[3]) * 1000
      resolve(ms)
    })
  })
}

async function main() {
  const t0 = Date.now()
  const timelinePath = path.join(OUT_DIR, 'timeline.json')
  const rawWebm = path.join(OUT_DIR, 'recording.webm')
  for (const f of [timelinePath, rawWebm]) {
    try {
      await stat(f)
    } catch {
      throw new Error(`${f} missing — run the recording first (node scripts/record.mjs or demo:render)`)
    }
  }
  const timeline = JSON.parse(await readFile(timelinePath, 'utf8'))

  // 1. trim head + CFR transcode + exact duration
  await mkdir(PUBLIC_DIR, { recursive: true })
  const footageMp4 = path.join(PUBLIC_DIR, 'recording.mp4')
  console.log('[render] transcoding footage (trim %dms, CFR %dfps)...', TRIM_MS, FPS)
  await runFfmpeg([
    '-y',
    '-ss', String(TRIM_MS / 1000),
    '-i', rawWebm,
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '18',
    '-r', String(FPS),
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    '-an',
    footageMp4,
  ])
  const videoDurationMs = await probeDurationMs(footageMp4)
  console.log('[render] footage: %dms -> %s', Math.round(videoDurationMs), footageMp4)

  // 2. bundle once, render per language
  console.log('[render] bundling Remotion project...')
  const bundleDir = await mkdtemp(path.join(tmpdir(), 'togence-demo-bundle-'))
  const serveUrl = await bundle({
    entryPoint: path.join(DEMO_DIR, 'src', 'index.ts'),
    outDir: bundleDir,
    onProgress: (p) => process.stdout.write(`\r[render] bundle ${p}%`),
  })
  process.stdout.write('\n')

  const inputPropsFor = (lang) => ({ videoSrc: 'recording.mp4', timeline, lang, videoDurationMs })
  console.log(
    '[render] composition: 1920x1080 @%dfps', FPS,
  )

  await mkdir(MEDIA_OUT_DIR, { recursive: true })
  const results = []
  for (const lang of langs) {
    // selectComposition PER LANGUAGE: the returned composition bakes resolved
    // props, and renderMedia prefers composition.props over its own inputProps —
    // sharing one zh-resolved composition made the en render byte-identical.
    const inputProps = inputPropsFor(lang)
    const composition = await selectComposition({ serveUrl, id: 'ProductDemo', inputProps })
    console.log(
      `[render] ${lang}: ${composition.width}x${composition.height} @${composition.fps}fps, ${composition.durationInFrames} frames`,
    )
    const outFile = path.join(MEDIA_OUT_DIR, `demo.${lang}.mp4`)
    const tRender = Date.now()
    console.log(`[render] rendering ${lang} (crf ${CRF})...`)
    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      outputLocation: outFile,
      inputProps,
      crf: CRF,
      x264Preset: 'medium',
      imageFormat: 'jpeg',
      onProgress: ({ progress }) => process.stdout.write(`\r[render] ${lang} ${(progress * 100).toFixed(0)}%`),
    })
    process.stdout.write('\n')
    const { size } = await stat(outFile)
    const renderMs = Date.now() - tRender
    results.push({ lang, outFile, sizeBytes: size, renderMs })
    console.log(`[render] ${lang} done: ${(size / 1048576).toFixed(2)} MB in ${(renderMs / 1000).toFixed(1)}s`)
  }

  await rm(bundleDir, { recursive: true, force: true })

  console.log('[render] summary', JSON.stringify({ crf: CRF, videoDurationMs: Math.round(videoDurationMs), results }, null, 2))
  await writeFile(
    path.join(OUT_DIR, 'render-report.json'),
    JSON.stringify({ crf: CRF, trimMs: TRIM_MS, videoDurationMs: Math.round(videoDurationMs), totalMs: Date.now() - t0, results }, null, 2) + '\n',
    'utf8',
  )
}

main()
  .then(() => {
    console.log('[render] done')
    process.exit(0)
  })
  .catch((e) => {
    console.error('[render] FAILED:', e)
    process.exit(1)
  })
