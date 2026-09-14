import React from 'react'
import {
  AbsoluteFill,
  Easing,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'
import { INTRO_FRAMES, OUTRO_FRAMES, TRIM_MS, type ProductDemoProps, type TimelineStep } from './schema'

const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1)
const EASE_IN = Easing.bezier(0.6, 0, 0.8, 0.4)

const MONO = "'Cascadia Code', 'JetBrains Mono', Consolas, 'Microsoft YaHei', ui-monospace, monospace"
const SANS = "'Geist', 'Public Sans', 'Microsoft YaHei', system-ui, sans-serif"

const INDIGO = '#6366F1'

const COPY = {
  introTagline: { zh: '企业级 LLM 全生命周期平台', en: 'The enterprise LLM lifecycle platform' },
  outroHeadline: {
    zh: ['从模型上传到线上推理', '一个控制台搞定'],
    en: ['From upload to live inference,', 'one console'],
  },
  outroCta: { zh: '注册，部署你的第一个模型', en: 'Sign up & deploy your first model' },
  brand: 'Togence — Enterprise LLM Platform',
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

function activeStepIndex(steps: TimelineStep[], tMs: number): number {
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i]!
    if (tMs >= s.startMs && tMs < s.endMs) return i
  }
  return -1
}

function stepAnchor(step: TimelineStep | null): { x: number; y: number } {
  const r = step?.focusRect
  if (!r) return { x: 0.5, y: 0.5 }
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 }
}

/**
 * The recorded console footage with a gentle per-step push-in: scale rises
 * ~3-10% toward the step's focus region over 0.5s, settles, and returns to 1
 * over the last 0.4s of the step. Zooming about any interior anchor keeps the
 * frame covered, so no edge clamping is needed.
 */
const Footage: React.FC<{ videoSrc: string; timeline: TimelineStep[]; lang: 'zh' | 'en' }> = ({ videoSrc, timeline, lang }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  // Footage-local frame -> wall-clock ms of the recording (head is trimmed).
  const tMs = (frame / fps) * 1000 + TRIM_MS

  const idx = activeStepIndex(timeline, tMs)
  const cur = idx >= 0 ? timeline[idx]! : null
  const prev = idx > 0 ? timeline[idx - 1]! : null

  const ZOOM_IN_MS = 500
  const ZOOM_OUT_MS = 400
  let scale = 1
  let anchor = { x: 0.5, y: 0.5 }
  if (cur) {
    const sMax = cur.focusRect ? 1.1 : 1.03
    const entry = clamp01((tMs - cur.startMs) / ZOOM_IN_MS)
    const exit = clamp01((tMs - (cur.endMs - ZOOM_OUT_MS)) / ZOOM_OUT_MS)
    const sEntry = interpolate(entry, [0, 1], [1, sMax], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
    scale = interpolate(exit, [0, 1], [sEntry, 1], { easing: EASE_IN, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
    const from = stepAnchor(prev)
    const to = stepAnchor(cur)
    anchor = {
      x: interpolate(entry, [0, 1], [from.x, to.x], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
      y: interpolate(entry, [0, 1], [from.y, to.y], { easing: EASE_OUT, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
    }
  }

  const footageFade = interpolate(frame, [0, 6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })

  return (
    <AbsoluteFill style={{ backgroundColor: '#000', opacity: footageFade }}>
      <AbsoluteFill style={{ overflow: 'hidden' }}>
        <div
          style={{
            width: '100%',
            height: '100%',
            scale: `${scale}`,
            transformOrigin: `${anchor.x * 100}% ${anchor.y * 100}%`,
          }}
        >
          <OffthreadVideo src={staticFile(videoSrc)} style={{ width: '100%', height: '100%' }} />
        </div>
      </AbsoluteFill>
      <SubtitleBar step={cur} steps={timeline} tMs={tMs} lang={lang} />
    </AbsoluteFill>
  )
}

const SubtitleBar: React.FC<{ step: TimelineStep | null; steps: TimelineStep[]; tMs: number; lang: 'zh' | 'en' }> = ({
  step,
  steps,
  tMs,
  lang,
}) => {
  if (!step) return null

  const IN_MS = 220
  const OUT_MS = 200
  const inP = clamp01((tMs - (step.startMs + 100)) / IN_MS)
  const outP = clamp01((tMs - (step.endMs - 60 - OUT_MS)) / OUT_MS)
  const opacity = Math.min(inP, 1 - outP)
  if (opacity <= 0.001) return null
  const rise = (1 - inP) * 14

  const idx = steps.findIndex((s) => s.id === step.id)
  const num = String(idx + 1).padStart(2, '0')

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 54 }}>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 16,
          background: 'rgba(10, 10, 16, 0.9)',
          border: '1px solid rgba(255, 255, 255, 0.24)',
          borderRadius: 12,
          boxShadow: '0 10px 34px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(0, 0, 0, 0.4)',
          padding: '13px 26px 13px 20px',
          opacity,
          translate: `0px ${rise}px`,
          fontFamily: MONO,
        }}
      >
        <span style={{ width: 9, height: 9, borderRadius: 999, backgroundColor: INDIGO }} />
        <span style={{ fontSize: 15, color: 'rgba(165, 180, 252, 0.95)', letterSpacing: '0.08em' }}>{num}</span>
        <span style={{ fontSize: 27, fontWeight: 500, color: '#FAFAFA', letterSpacing: '0.01em', whiteSpace: 'nowrap' }}>
          {step.title[lang]}
        </span>
      </div>
    </AbsoluteFill>
  )
}

const IntroCard: React.FC<{ lang: 'zh' | 'en' }> = ({ lang }) => {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const containerOpacity = interpolate(frame, [0, 6, INTRO_FRAMES - 7, INTRO_FRAMES - 1], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const markScale = spring({ fps, frame, config: { damping: 200, mass: 0.7 }, durationInFrames: 22 })
  const nameOpacity = interpolate(frame, [7, 19], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT })
  const nameRise = interpolate(frame, [7, 19], [18, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT })
  const tagOpacity = interpolate(frame, [14, 26], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT })
  const lineW = interpolate(frame, [10, 40], [0, 300], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT })

  return (
    <AbsoluteFill style={{ backgroundColor: '#050508', opacity: containerOpacity }}>
      <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 30 }}>
        <div
          style={{
            width: 92,
            height: 92,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: `3px solid ${INDIGO}`,
            borderRadius: 16,
            fontFamily: MONO,
            fontSize: 38,
            fontWeight: 700,
            color: '#FAFAFA',
            letterSpacing: '0.04em',
            scale: `${0.85 + 0.15 * markScale}`,
          }}
        >
          TG
        </div>
        <div
          style={{
            fontFamily: MONO,
            fontSize: 72,
            fontWeight: 700,
            color: '#FAFAFA',
            letterSpacing: '0.3em',
            marginRight: '-0.3em',
            opacity: nameOpacity,
            translate: `0px ${nameRise}px`,
          }}
        >
          TOGENCE
        </div>
        <div
          style={{
            fontFamily: MONO,
            fontSize: 21,
            color: '#9CA3AF',
            letterSpacing: '0.08em',
            opacity: tagOpacity,
          }}
        >
          {COPY.introTagline[lang]}
        </div>
        <div style={{ width: lineW, height: 2, backgroundColor: INDIGO, opacity: 0.85 }} />
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

const OutroCard: React.FC<{ lang: 'zh' | 'en' }> = ({ lang }) => {
  const frame = useCurrentFrame()
  const containerOpacity = interpolate(frame, [0, 6, OUTRO_FRAMES - 7, OUTRO_FRAMES - 1], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const headOpacity = interpolate(frame, [4, 16], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT })
  const headRise = interpolate(frame, [4, 16], [16, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT })
  const ctaOpacity = interpolate(frame, [12, 24], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT })
  const ctaScale = interpolate(frame, [12, 24], [0.94, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE_OUT })

  return (
    <AbsoluteFill style={{ backgroundColor: '#050508', opacity: containerOpacity }}>
      <AbsoluteFill style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            fontFamily: SANS,
            fontSize: 48,
            fontWeight: 600,
            color: '#FAFAFA',
            textAlign: 'center',
            lineHeight: 1.4,
            opacity: headOpacity,
            translate: `0px ${headRise}px`,
          }}
        >
          {COPY.outroHeadline[lang][0]}
          <br />
          {COPY.outroHeadline[lang][1]}
        </div>
        <div
          style={{
            marginTop: 48,
            display: 'inline-flex',
            alignItems: 'center',
            background: INDIGO,
            color: '#FFFFFF',
            borderRadius: 999,
            padding: '19px 42px',
            fontFamily: MONO,
            fontSize: 24,
            fontWeight: 600,
            letterSpacing: '0.02em',
            opacity: ctaOpacity,
            scale: `${ctaScale}`,
          }}
        >
          {COPY.outroCta[lang]} →
        </div>
        <div style={{ marginTop: 34, fontFamily: MONO, fontSize: 16, color: '#71717A', letterSpacing: '0.06em', opacity: ctaOpacity }}>
          {COPY.brand}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  )
}

export const ProductDemo: React.FC<ProductDemoProps> = ({ videoSrc, timeline, lang, videoDurationMs }) => {
  const { fps } = useVideoConfig()
  const footageFrames = Math.max(1, Math.ceil((videoDurationMs / 1000) * fps))

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Sequence from={0} durationInFrames={INTRO_FRAMES} layout="absolute-fill">
        <IntroCard lang={lang} />
      </Sequence>
      <Sequence from={INTRO_FRAMES} durationInFrames={footageFrames} layout="absolute-fill">
        <Footage videoSrc={videoSrc} timeline={timeline} lang={lang} />
      </Sequence>
      <Sequence from={INTRO_FRAMES + footageFrames} durationInFrames={OUTRO_FRAMES} layout="absolute-fill">
        <OutroCard lang={lang} />
      </Sequence>
    </AbsoluteFill>
  )
}
