export function SovereigntyMotif({ kind }: { kind: 'boundary' | 'ownership' | 'audit' }) {
  if (kind === 'boundary') {
    return (
      <svg viewBox="0 0 280 34" preserveAspectRatio="xMinYMid meet" className="mt-3.5 h-8 w-full overflow-visible" fill="none" aria-hidden="true">
        <line x1={2} y1={17} x2={208} y2={17} stroke="var(--ldg-stroke-soft)" strokeWidth={1.2} />
        <line x1={208} y1={4} x2={208} y2={30} stroke="var(--ldg-mint-b)" strokeWidth={1.3} strokeDasharray="2.5 2.5" />
        <rect x={222} y={7} width={54} height={20} stroke="var(--ldg-stroke-mid)" strokeWidth={1} strokeDasharray="2 3" />
        <line x1={228} y1={23} x2={270} y2={11} stroke="var(--ldg-mint-b)" strokeWidth={1.2} strokeOpacity={0.65} />
        <g className="ldg-ephemeral-pkt">
          <rect x={4} y={13} width={22} height={8} fill="var(--ldg-mint-b)" fillOpacity={0.22} stroke="var(--ldg-mint-b)" strokeWidth={1.1} />
        </g>
        <g className="ldg-ephemeral-pkt ldg-ephemeral-pkt-2">
          <rect x={4} y={13} width={16} height={8} fill="var(--ldg-indigo-b)" fillOpacity={0.22} stroke="var(--ldg-indigo-b)" strokeWidth={1.1} />
        </g>
        <g className="ldg-ephemeral-pkt ldg-ephemeral-pkt-3">
          <rect x={4} y={13} width={18} height={8} fill="var(--ldg-mint-b)" fillOpacity={0.22} stroke="var(--ldg-mint-b)" strokeWidth={1.1} />
        </g>
        <circle cx={208} cy={17} r={3.5} fill="var(--ldg-surface-deep)" stroke="var(--ldg-mint-b)" strokeWidth={1.4} />
        <circle cx={208} cy={17} r={7.5} fill="var(--ldg-mint-b)" fillOpacity={0.24} className="ldg-breathe" />
      </svg>
    )
  }

  if (kind === 'ownership') {
    return (
      <svg viewBox="0 0 280 34" preserveAspectRatio="xMinYMid meet" className="mt-3.5 h-8 w-full overflow-visible" fill="none" aria-hidden="true">
        <line x1={12} y1={17} x2={118} y2={17} stroke="var(--ldg-stroke-mid)" strokeWidth={1.2} />
        <line x1={12} y1={17} x2={118} y2={17} pathLength={100} stroke="var(--ldg-indigo-b)" strokeWidth={1.6} className="ldg-comet" />
        <line x1={162} y1={17} x2={268} y2={17} stroke="var(--ldg-stroke-mid)" strokeWidth={1.2} />
        <line x1={162} y1={17} x2={268} y2={17} pathLength={100} stroke="var(--ldg-indigo-b)" strokeWidth={1.6} className="ldg-comet ldg-comet-delay" />
        <circle cx={140} cy={17} r={14} stroke="var(--ldg-indigo-b)" strokeOpacity={0.45} strokeWidth={1.1} strokeDasharray="3 4" className="ldg-perimeter-spin" />
        <rect x={131} y={8} width={18} height={18} fill="var(--ldg-surface-deep)" stroke="var(--ldg-indigo-b)" strokeWidth={1.3} />
        <rect x={136} y={13} width={8} height={8} fill="var(--ldg-indigo-b)" fillOpacity={0.85} />
        <rect x={2} y={13} width={10} height={8} stroke="var(--ldg-stroke-mid)" strokeWidth={1.1} fill="var(--ldg-surface-deep)" />
        <rect x={268} y={13} width={10} height={8} stroke="var(--ldg-indigo-b)" strokeWidth={1.2} fill="var(--ldg-surface-deep)" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 280 34" preserveAspectRatio="xMinYMid meet" className="mt-3.5 h-8 w-full overflow-hidden" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sovScanGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--ldg-indigo-b)" stopOpacity="0" />
          <stop offset="50%" stopColor="var(--ldg-indigo-c)" stopOpacity="0.85" />
          <stop offset="100%" stopColor="var(--ldg-indigo-b)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x={1} y={6} width={278} height={22} fill="var(--ldg-surface-deep)" stroke="var(--ldg-stroke-soft)" strokeWidth={1} />
      {[12, 28, 44, 60, 76, 92, 108, 124, 140, 156, 172, 188, 204, 220, 236, 252].map((x, idx) => (
        <rect
          key={x}
          x={x}
          y={idx % 3 === 0 ? 11 : 14}
          width={10}
          height={idx % 3 === 0 ? 12 : 6}
          fill={idx % 4 === 0 ? 'var(--ldg-indigo-b)' : 'var(--ldg-stroke-mid)'}
          fillOpacity={idx % 4 === 0 ? 0.72 : 0.45}
        />
      ))}
      <rect x={1} y={6} width={76} height={22} fill="url(#sovScanGrad)" fillOpacity={0.28} className="ldg-scanline" />
    </svg>
  )
}
