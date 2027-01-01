import { expect, it } from 'vitest'
import { trainingDatasets } from './lineage'

it('terminates when lineage cycles and does not retain results across organizations', () => {
  const cycle = [
    { outputVersionId: 'a', baseVersionId: 'b', datasetId: 'train-a' },
    { outputVersionId: 'b', baseVersionId: 'a', datasetId: 'train-b' },
  ]
  expect(trainingDatasets(cycle, 'a')).toEqual(new Set(['train-a', 'train-b']))
  expect(trainingDatasets(undefined, 'a').has('train-a')).toBe(false)
  expect(trainingDatasets([{ outputVersionId: 'a', baseVersionId: 'b', datasetId: 'new' }], 'a')).toEqual(new Set(['new']))
})
it('flags shared ancestors and comparator training data but excludes unrelated outputs', () => {
  const jobs = [
    { outputVersionId: 'v3', baseVersionId: 'v2', datasetId: 'second' },
    { outputVersionId: 'v2', baseVersionId: 'v1', datasetId: 'first' },
    { outputVersionId: 'live', baseVersionId: 'v2', datasetId: 'other' },
    { outputVersionId: 'v4', baseVersionId: 'v3', datasetId: 'later' },
  ]
  expect(trainingDatasets(jobs, 'v3', 'live')).toEqual(new Set(['first', 'second', 'other']))
  expect(trainingDatasets(jobs, 'v3', null)).toEqual(new Set(['first', 'second']))
})
