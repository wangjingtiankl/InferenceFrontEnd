import React from 'react'
import { Composition } from 'remotion'
import { ProductDemo } from './ProductDemo'
import { FPS, HEIGHT, INTRO_FRAMES, OUTRO_FRAMES, WIDTH, productDemoSchema, type ProductDemoProps } from './schema'

export const REMOTION_COMP_ID = 'ProductDemo'

export const RemotionRoot: React.FC = () => (
  <Composition
    id={REMOTION_COMP_ID}
    component={ProductDemo}
    schema={productDemoSchema}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    durationInFrames={INTRO_FRAMES + 10 * FPS + OUTRO_FRAMES}
    defaultProps={
      {
        videoSrc: 'recording.mp4',
        timeline: [],
        lang: 'zh',
        videoDurationMs: 10_000,
      } satisfies ProductDemoProps
    }
    calculateMetadata={({ props }) => ({
      durationInFrames: INTRO_FRAMES + Math.ceil((props.videoDurationMs / 1000) * FPS) + OUTRO_FRAMES,
    })}
  />
)
