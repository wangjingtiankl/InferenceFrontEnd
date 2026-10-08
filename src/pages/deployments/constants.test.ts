// Deployment wizard constants (ADR-0045) — the interconnect label is matched on
// the catalog gpuType id/name (no backend field): NVLink-class types badge
// NVLink, the known PCIe roster badges PCIe, unknown types omit the badge. The
// plan-topology summary renders TP/PP only when the parallel size is >1.
import { describe, expect, it } from 'vitest'
import { interconnectForGpuType, planTopology } from './constants'

describe('interconnectForGpuType', () => {
  it('NVLink-class names (explicit NVLink / H20) badge nvlink', () => {
    expect(interconnectForGpuType('NVLink-H20-96G')).toBe('nvlink')
    expect(interconnectForGpuType('H20-96G')).toBe('nvlink')
    expect(interconnectForGpuType('h20')).toBe('nvlink')
  })

  it('the known PCIe roster (4090/5090/L20/A100/A800/H800) badges pcie', () => {
    expect(interconnectForGpuType('RTX 4090-24G')).toBe('pcie')
    expect(interconnectForGpuType('4090-24G')).toBe('pcie')
    expect(interconnectForGpuType('5090-32G')).toBe('pcie')
    expect(interconnectForGpuType('L20-48G')).toBe('pcie')
    expect(interconnectForGpuType('A100-80G')).toBe('pcie')
    expect(interconnectForGpuType('A800-80G')).toBe('pcie')
    expect(interconnectForGpuType('H800-80G')).toBe('pcie')
  })

  it('unknown types omit the badge rather than guess', () => {
    expect(interconnectForGpuType('V100-32G')).toBeNull()
    expect(interconnectForGpuType('')).toBeNull()
  })
})

describe('planTopology', () => {
  it('renders TP only when >1, PP only when >1', () => {
    expect(planTopology({ gpuType: 'H20-96G', gpuCount: 8, tensorParallelSize: 8, pipelineParallelSize: 1 })).toBe('H20-96G×8 · TP=8')
    expect(planTopology({ gpuType: 'A100-80G', gpuCount: 1, tensorParallelSize: 1, pipelineParallelSize: 1 })).toBe('A100-80G×1')
  })

  it('renders PP when the plan pipeline-parallelizes', () => {
    expect(planTopology({ gpuType: 'A100-80G', gpuCount: 8, tensorParallelSize: 4, pipelineParallelSize: 2 })).toBe('A100-80G×8 · TP=4 · PP=2')
  })

  it('treats missing parallel sizes as 1', () => {
    expect(planTopology({ gpuType: 'L20-48G', gpuCount: 2 })).toBe('L20-48G×2')
  })
})
