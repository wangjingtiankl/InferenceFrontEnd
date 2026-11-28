import { z } from 'zod'


export const FPS = 30
export const WIDTH = 1920
export const HEIGHT = 1080




export const INTRO_FRAMES = 2 * FPS
export const OUTRO_FRAMES = Math.round(2.5 * FPS)
export const TRIM_MS = 600

export const focusRectSchema = z.object({
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
})

export const timelineStepSchema = z.object({
  id: z.string(),
  title: z.object({ zh: z.string(), en: z.string() }),
  startMs: z.number(),
  endMs: z.number(),
  focusSelector: z.string().optional(),
  focusRect: focusRectSchema.optional(),
})

export const productDemoSchema = z.object({

  videoSrc: z.string(),
  timeline: z.array(timelineStepSchema),
  lang: z.enum(['zh', 'en']),

  videoDurationMs: z.number().positive(),
})

export type FocusRect = z.infer<typeof focusRectSchema>
export type TimelineStep = z.infer<typeof timelineStepSchema>
export type ProductDemoProps = z.infer<typeof productDemoSchema>
