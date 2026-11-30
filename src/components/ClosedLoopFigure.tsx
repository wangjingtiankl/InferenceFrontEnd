
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { prefersReducedMotion } from '@/lib/motion'
import { mountClosedLoop, type ClosedLoopStrings } from './closedLoop/engine'

export function ClosedLoopFigure() {
  const { t, i18n } = useTranslation()
  const svgRef = useRef<SVGSVGElement | null>(null)

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const strings: ClosedLoopStrings = {
      gateFront: t('landing.hero.closedLoop.gateFront'),
      gateBack: t('landing.hero.closedLoop.gateBack'),
      metricVersion: t('landing.hero.closedLoop.metric.version'),
      metricThree: t('landing.hero.closedLoop.metric.three'),
      metricDelta: t('landing.hero.closedLoop.metric.delta'),
      metricNone: t('landing.hero.closedLoop.metric.none'),
      stages: {
        deploying: {
          stage: t('landing.hero.closedLoop.stages.deploying.stage'),
          detail: t('landing.hero.closedLoop.stages.deploying.detail'),
          label: t('landing.hero.closedLoop.stages.deploying.label'),
        },
        reflow: {
          stage: t('landing.hero.closedLoop.stages.reflow.stage'),
          detail: t('landing.hero.closedLoop.stages.reflow.detail'),
          label: t('landing.hero.closedLoop.stages.reflow.label'),
        },
        closed: {
          stage: t('landing.hero.closedLoop.stages.closed.stage'),
          detail: t('landing.hero.closedLoop.stages.closed.detail'),
          label: t('landing.hero.closedLoop.stages.closed.label'),
        },
        training: {
          stage: t('landing.hero.closedLoop.stages.training.stage'),
          detail: t('landing.hero.closedLoop.stages.training.detail'),
          label: t('landing.hero.closedLoop.stages.training.label'),
        },
        handoffEval: {
          stage: t('landing.hero.closedLoop.stages.handoffEval.stage'),
          detail: t('landing.hero.closedLoop.stages.handoffEval.detail'),
          label: t('landing.hero.closedLoop.stages.handoffEval.label'),
        },
        evaluating: {
          stage: t('landing.hero.closedLoop.stages.evaluating.stage'),
          detail: t('landing.hero.closedLoop.stages.evaluating.detail'),
          label: t('landing.hero.closedLoop.stages.evaluating.label'),
        },
        handoffDeploy: {
          stage: t('landing.hero.closedLoop.stages.handoffDeploy.stage'),
          detail: t('landing.hero.closedLoop.stages.handoffDeploy.detail'),
          label: t('landing.hero.closedLoop.stages.handoffDeploy.label'),
        },
      },
    }
    const handle = mountClosedLoop(svg, { reducedMotion: prefersReducedMotion(), strings })
    return () => handle.destroy()
  }, [i18n.language, t])

  return (
    <div className="closed-loop-figure mx-auto flex max-w-[520px] items-center justify-center lg:max-w-none">
      <svg
        ref={svgRef}
        className="closed-loop"
        viewBox="0 -8 520 484"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={t('landing.hero.figureLabel')}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="closedLoopSheen" x1="0" y1="0" x2="1" y2="0">
            <stop className="cl-stop-sheen-0" offset="0" />
            <stop className="cl-stop-sheen-1" offset=".45" />
            <stop className="cl-stop-sheen-1" offset=".55" />
            <stop className="cl-stop-sheen-0" offset="1" />
          </linearGradient>
          <filter id="closedLoopFGlow" x="-90%" y="-90%" width="280%" height="280%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <filter id="closedLoopFCard" x="-40%" y="-40%" width="180%" height="180%">
            <feDropShadow className="cl-shadow-card" dx="0" dy="5" stdDeviation="8" />
          </filter>
          <filter id="closedLoopFCardHot" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow className="cl-shadow-hot" dx="0" dy="7" stdDeviation="13" />
          </filter>
          <filter id="closedLoopFPk" x="-90%" y="-90%" width="280%" height="280%">
            <feDropShadow className="cl-shadow-pk" dx="0" dy="2" stdDeviation="3" />
          </filter>

          <clipPath id="closedLoopClipT">
            <rect x="22" y="76" width="156" height="100" rx="15" />
          </clipPath>
          <clipPath id="closedLoopClipE">
            <rect x="22" y="250" width="156" height="118" rx="15" />
          </clipPath>
          <clipPath id="closedLoopClipD">
            <rect x="336" y="142" width="160" height="112" rx="15" />
          </clipPath>
          <clipPath id="closedLoopClipGate">
            <circle cx="0" cy="0" r="24" />
          </clipPath>

          <clipPath id="closedLoopClipWipeStage">
            <rect id="closedLoopWipeStage" x="22" y="422" width="0" height="28" />
          </clipPath>
          <clipPath id="closedLoopClipWipeDetail">
            <rect id="closedLoopWipeDetail" x="22" y="450" width="0" height="18" />
          </clipPath>
          <clipPath id="closedLoopClipWipeMetric">
            <rect id="closedLoopWipeMetric" x="498" y="426" width="0" height="26" />
          </clipPath>
          <clipPath id="closedLoopClipWipeMetricLab">
            <rect id="closedLoopWipeMetricLab" x="498" y="452" width="0" height="16" />
          </clipPath>
          <clipPath id="closedLoopClipWipeEval1">
            <rect id="closedLoopWipeEval1" x="38" y="340" width="0" height="18" />
          </clipPath>
          <clipPath id="closedLoopClipWipeEval2">
            <rect id="closedLoopWipeEval2" x="80" y="340" width="0" height="18" />
          </clipPath>
          <clipPath id="closedLoopClipWipeDeploy">
            <rect id="closedLoopWipeDeploy" x="384" y="202" width="0" height="18" />
          </clipPath>
          <clipPath id="closedLoopClipWipeLive1">
            <rect id="closedLoopWipeLive1" x="384" y="234" width="0" height="16" />
          </clipPath>
          <clipPath id="closedLoopClipWipeLive2">
            <rect id="closedLoopWipeLive2" x="426" y="234" width="0" height="16" />
          </clipPath>
          <clipPath id="closedLoopClipWipeLive3">
            <rect id="closedLoopWipeLive3" x="460" y="234" width="0" height="16" />
          </clipPath>
          <clipPath id="closedLoopClipWipeArr1">
            <rect id="closedLoopWipeArr1" x="38" y="142" width="0" height="20" />
          </clipPath>
          <clipPath id="closedLoopClipWipeArr2">
            <rect id="closedLoopWipeArr2" x="74" y="142" width="0" height="20" />
          </clipPath>
          <clipPath id="closedLoopClipWipeArr3">
            <rect id="closedLoopWipeArr3" x="106" y="142" width="0" height="20" />
          </clipPath>

          <mask id="closedLoopSlots" maskUnits="userSpaceOnUse" x="0" y="-8" width="520" height="484">
            <rect className="cl-mask-bg" x="0" y="-8" width="520" height="484" />
            <path className="cl-mask-slot" d="M160 76 L 160 176" />
            <path className="cl-mask-slot" d="M160 250 L 160 368" />
            <path className="cl-mask-slot" d="M352 254 L 352 172 Q 352 142 382 142" />
          </mask>
        </defs>

        <g id="closedLoopPins" aria-hidden="true" />

        <g>
          <g>
            <path className="cl-rail-halo" d="M160 176 L 160 250" />
            <path className="cl-rail" id="closedLoopRailA" d="M160 176 L 160 250" />
            <path className="cl-rail-core" d="M160 176 L 160 250" />
            <path className="cl-rail-flow" id="closedLoopFlowA" d="M160 176 L 160 250" />
            <path className="cl-trail" id="closedLoopTrailA" d="M160 176 L 160 250" />
          </g>
          <g>
            <path className="cl-rail-halo" d="M160 368 C 240 368 268 254 352 254" />
            <path className="cl-rail" id="closedLoopRailC" d="M160 368 C 240 368 268 254 352 254" />
            <path className="cl-rail-core" d="M160 368 C 240 368 268 254 352 254" />
            <path className="cl-rail-flow" id="closedLoopFlowC" d="M160 368 C 240 368 268 254 352 254" />
            <path className="cl-trail" id="closedLoopTrailC" d="M160 368 C 240 368 268 254 352 254" />
          </g>
          <g>
            <path className="cl-rail-halo cl-mint" d="M382 142 C 372 76 300 28 210 30 C 168 31 160 50 160 76" />
            <path className="cl-rail cl-mint" id="closedLoopRailE" d="M382 142 C 372 76 300 28 210 30 C 168 31 160 50 160 76" />
            <path className="cl-rail-core cl-mint" d="M382 142 C 372 76 300 28 210 30 C 168 31 160 50 160 76" />
            <path className="cl-rail-flow cl-mint" id="closedLoopFlowE" d="M382 142 C 372 76 300 28 210 30 C 168 31 160 50 160 76" />
            <path className="cl-trail cl-mint" id="closedLoopTrailE" d="M382 142 C 372 76 300 28 210 30 C 168 31 160 50 160 76" />
          </g>
        </g>

        <g>
          <g id="closedLoopTile0">
            <rect className="cl-tile" x="-14" y="-7" width="28" height="14" rx="3.4" />
            <text className="cl-tile-text" x="0" y="3.2">
              12.4k
            </text>
          </g>
          <g id="closedLoopTile1">
            <rect className="cl-tile" x="-14" y="-7" width="28" height="14" rx="3.4" />
            <text className="cl-tile-text" x="0" y="3.2">
              83ms
            </text>
          </g>
          <g id="closedLoopTile2">
            <rect className="cl-tile" x="-14" y="-7" width="28" height="14" rx="3.4" />
            <text className="cl-tile-text" x="0" y="3.2">
              0
            </text>
          </g>
        </g>

        <g id="closedLoopPacket">
          <g id="closedLoopPkShell">
            <rect className="cl-pk-shell" x="-17" y="-11" width="34" height="22" rx="7.5" />
            <g className="cl-pk-pay" data-kind="data">
              <rect className="cl-pk-data" x="-9" y="-8.25" width="18" height="3.5" rx="1.75" />
              <rect className="cl-pk-data" x="-9" y="-1.75" width="18" height="3.5" rx="1.75" />
              <rect className="cl-pk-data" x="-9" y="4.75" width="18" height="3.5" rx="1.75" />
            </g>
            <g className="cl-pk-pay" data-kind="two">
              <rect className="cl-pk-two-old" x="-12" y="-5.5" width="11" height="11" rx="3" />
              <rect className="cl-pk-two-new" x="1" y="-5.5" width="11" height="11" rx="3" />
            </g>
            <g className="cl-pk-pay" data-kind="node">
              <rect className="cl-pk-node" x="-9" y="-8" width="18" height="16" rx="5.5" />
              <rect className="cl-pk-node-core" x="-4.5" y="-3.5" width="9" height="9" rx="3" />
            </g>
          </g>
          <g className="cl-pk-pay" data-kind="mint" opacity="0">
            <rect className="cl-pk-mint" x="-6" y="-4.4" width="12" height="8.8" rx="3.4" />
          </g>
        </g>

        <g id="closedLoopTrain">
          <rect className="cl-node-glow" id="closedLoopTrainGlow" x="14" y="68" width="172" height="116" rx="24" />
          <g>
            <rect className="cl-node-card" id="closedLoopTrainCard" x="22" y="76" width="156" height="100" rx="15" />
            <g clipPath="url(#closedLoopClipT)">
              <rect
                className="cl-sheen"
                id="closedLoopSheenT"
                x="-60"
                y="76"
                width="60"
                height="100"
                fill="url(#closedLoopSheen)"
                opacity="0"
              />
            </g>
            <text className="cl-node-title" x="38" y="96">
              {t('landing.hero.closedLoop.train')}
            </text>
            <text className="cl-node-badge" x="132" y="96" textAnchor="end">
              {t('landing.hero.closedLoop.badgeJob')}
            </text>
            <g id="closedLoopTrainTicks" />
            <g id="closedLoopTrainClaims" />
            <g id="closedLoopTrainArrival" opacity="0">
              <text className="cl-node-mini" x="38" y="140">
                {t('landing.hero.closedLoop.lastRound')}
              </text>
              <g clipPath="url(#closedLoopClipWipeArr1)">
                <text className="cl-node-num" id="closedLoopTrainArr1" x="38" y="158">
                  12.4k
                </text>
              </g>
              <g clipPath="url(#closedLoopClipWipeArr2)">
                <text className="cl-node-num" id="closedLoopTrainArr2" x="74" y="158">
                  83ms
                </text>
              </g>
              <g clipPath="url(#closedLoopClipWipeArr3)">
                <text className="cl-node-num" id="closedLoopTrainArr3" x="106" y="158">
                  0
                </text>
              </g>
            </g>
          </g>
          <g className="cl-slot" data-slot="F">
            <rect className="cl-slot-win" x="141" y="76" width="37" height="100" />
            <line className="cl-slot-edge" x1="141" y1="82" x2="141" y2="170" />
            <line className="cl-slot-edge" x1="178" y1="82" x2="178" y2="170" />
          </g>
        </g>

        <g id="closedLoopEval">
          <rect className="cl-node-glow" id="closedLoopEvalGlow" x="14" y="242" width="172" height="134" rx="24" />
          <g>
            <rect className="cl-node-card" id="closedLoopEvalCard" x="22" y="250" width="156" height="118" rx="15" />
            <g clipPath="url(#closedLoopClipE)">
              <rect
                className="cl-sheen"
                id="closedLoopSheenE"
                x="-60"
                y="250"
                width="60"
                height="118"
                fill="url(#closedLoopSheen)"
                opacity="0"
              />
            </g>
            <text className="cl-node-title" x="38" y="272">
              {t('landing.hero.closedLoop.eval')}
            </text>
            <text className="cl-node-badge" x="132" y="272" textAnchor="end">
              {t('landing.hero.closedLoop.badgeRun')}
            </text>
            <text className="cl-node-tag" x="38" y="294">
              v1
            </text>
            <text className="cl-node-tag" id="closedLoopEvalTag2" x="80" y="294">
              v2
            </text>
            <rect className="cl-node-sq" id="closedLoopEvalOld1" x="38" y="302" width="14" height="8" rx="2.5" />
            <rect className="cl-node-sq" id="closedLoopEvalOld2" x="38" y="314" width="14" height="8" rx="2.5" />
            <rect className="cl-node-sq" id="closedLoopEvalOld3" x="38" y="326" width="14" height="8" rx="2.5" />
            <rect className="cl-node-sq" id="closedLoopEvalSq1" x="80" y="302" width="14" height="8" rx="2.5" />
            <rect className="cl-node-sq" id="closedLoopEvalSq2" x="80" y="314" width="14" height="8" rx="2.5" />
            <rect className="cl-node-sq" id="closedLoopEvalSq3" x="80" y="326" width="14" height="8" rx="2.5" />
            <g clipPath="url(#closedLoopClipWipeEval1)">
              <text className="cl-node-score" id="closedLoopEvalSc1" x="38" y="352">
                72.4
              </text>
            </g>
            <g clipPath="url(#closedLoopClipWipeEval2)">
              <text className="cl-node-score cl-hi" id="closedLoopEvalSc2" x="80" y="352">
                86.1
              </text>
            </g>
          </g>
          <g className="cl-slot" data-slot="B">
            <rect className="cl-slot-win" x="141" y="250" width="37" height="118" />
            <line className="cl-slot-edge" x1="141" y1="256" x2="141" y2="362" />
            <line className="cl-slot-edge" x1="178" y1="256" x2="178" y2="362" />
          </g>
        </g>

        <g id="closedLoopDeploy">
          <rect className="cl-node-glow" id="closedLoopDeployGlow" x="328" y="134" width="176" height="128" rx="24" />
          <g>
            <rect className="cl-node-card" id="closedLoopDeployCard" x="336" y="142" width="160" height="112" rx="15" />
            <g clipPath="url(#closedLoopClipD)">
              <rect
                className="cl-sheen"
                id="closedLoopSheenD"
                x="-60"
                y="142"
                width="60"
                height="112"
                fill="url(#closedLoopSheen)"
                opacity="0"
              />
            </g>
            <text className="cl-node-title" x="384" y="162">
              {t('landing.hero.closedLoop.deploy')}
            </text>
            <text className="cl-node-badge" x="486" y="162" textAnchor="end">
              {t('landing.hero.closedLoop.badgeHour')}
            </text>
            <rect className="cl-deploy-plate" x="384" y="174" width="24" height="24" rx="7" />
            <g id="closedLoopDeployLive">
              <rect className="cl-deploy-core" id="closedLoopDeployCore" x="391" y="181" width="10" height="10" rx="3" />
              <rect className="cl-deploy-bar1" id="closedLoopDeployBar1" x="418" y="176" width="0" height="6" rx="3" />
              <rect className="cl-deploy-bar2" id="closedLoopDeployBar2" x="418" y="190" width="0" height="6" rx="3" />
              <g clipPath="url(#closedLoopClipWipeDeploy)">
                <text className="cl-node-score cl-deploy-ok" id="closedLoopDeployOk" x="384" y="216">
                  200 OK
                </text>
              </g>
              <text className="cl-node-tag" x="384" y="234">
                {t('landing.hero.closedLoop.onlineOnly')}
              </text>
              <g clipPath="url(#closedLoopClipWipeLive1)">
                <text className="cl-node-num" id="closedLoopLive1" x="384" y="248">
                  12.4k
                </text>
              </g>
              <g clipPath="url(#closedLoopClipWipeLive2)">
                <text className="cl-node-num" id="closedLoopLive2" x="426" y="248">
                  83ms
                </text>
              </g>
              <g clipPath="url(#closedLoopClipWipeLive3)">
                <text className="cl-node-num" id="closedLoopLive3" x="460" y="248">
                  0
                </text>
              </g>
            </g>
          </g>
          <g className="cl-slot" data-slot="D">
            <path className="cl-slot-win" d="M336 254 L 368 254 L 368 168 L 382 142 L 366 142 L 352 168 L 352 254 Z" />
            <line className="cl-slot-edge" x1="368" y1="160" x2="368" y2="248" />
            <line className="cl-slot-edge" x1="352" y1="174" x2="352" y2="248" />
          </g>
        </g>

        <use id="closedLoopXray" href="#closedLoopPacket" mask="url(#closedLoopSlots)" />

        <g id="closedLoopGate">
          <g id="closedLoopGateRotor">
            <circle className="cl-gate-ring2" cx="0" cy="0" r="19" />
            <g clipPath="url(#closedLoopClipGate)">
              <rect className="cl-gate-blade" id="closedLoopBladeT" x="-24" y="-24" width="48" height="24" rx="3" />
              <rect className="cl-gate-blade" id="closedLoopBladeB" x="-24" y="0" width="48" height="24" rx="3" />
            </g>
            <circle className="cl-gate-core" cx="0" cy="0" r="9" />
            <circle className="cl-gate-ring" cx="0" cy="0" r="25" />
          </g>
          <g id="closedLoopGateLabel" transform="translate(0,42)">
            <g id="closedLoopGateFlip">
              <rect className="cl-gate-card" id="closedLoopGateCard" x="-40" y="0" width="80" height="26" rx="8" />
              <g className="cl-gate-front" id="closedLoopGateFront">
                <text className="cl-gate-text" x="0" y="17">
                  {t('landing.hero.closedLoop.gateFront')}
                </text>
              </g>
              <g className="cl-gate-back" id="closedLoopGateBack">
                <text className="cl-gate-text" x="0" y="17">
                  {t('landing.hero.closedLoop.gateBack')}
                </text>
              </g>
            </g>
          </g>
        </g>

        <circle className="cl-ring" id="closedLoopRingT" cx="0" cy="0" r="4" />
        <circle className="cl-ring" id="closedLoopRingE" cx="0" cy="0" r="4" />
        <circle className="cl-ring" id="closedLoopRingD" cx="0" cy="0" r="4" />
        <circle className="cl-ring cl-mint" id="closedLoopRingG" cx="0" cy="0" r="4" />
        <circle className="cl-ring cl-mint" id="closedLoopArrivalRing" cx="0" cy="0" r="4" opacity="0" />

        <g id="closedLoopReadout">
          <line className="cl-readout-rule" x1="22" y1="398" x2="498" y2="398" />
          <text className="cl-readout-label" x="22" y="418">
            {t('landing.hero.closedLoop.roundLabel')}
          </text>
          <g clipPath="url(#closedLoopClipWipeStage)">
            <text className="cl-readout-stage" id="closedLoopRdStage" x="22" y="446">
              {t('landing.hero.closedLoop.stages.training.stage')}
            </text>
          </g>
          <g clipPath="url(#closedLoopClipWipeDetail)">
            <text className="cl-readout-detail" id="closedLoopRdDetail" x="22" y="464">
              {t('landing.hero.closedLoop.stages.training.detail')}
            </text>
          </g>
          <g clipPath="url(#closedLoopClipWipeMetric)">
            <text className="cl-readout-metric" id="closedLoopRdMetric" x="498" y="446">
              1/12
            </text>
          </g>
          <g clipPath="url(#closedLoopClipWipeMetricLab)">
            <text className="cl-readout-metric-lab" id="closedLoopRdMetricLab" x="498" y="464">
              {t('landing.hero.closedLoop.stages.training.label')}
            </text>
          </g>
        </g>
      </svg>
    </div>
  )
}
