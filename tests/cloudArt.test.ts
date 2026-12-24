import { describe, expect, it } from 'vitest'
import { INTERIM_CLOUD, resolveStageArt, STAGE_ART_NAMES, type StageArt } from '../utils/cloudArt'
import { CLOUD_STAGE_DAYS } from '../utils/dailyLoop'

const cloud = INTERIM_CLOUD
const split: StageArt<string> = {
  flat: 'flat-0',
  body: 'body-0',
  backdrop: 'back-0',
  shadow: 'shadow-0',
  cloud,
}
const flatOnly: StageArt<string> = { flat: 'flat-1' }

describe('resolveStageArt', () => {
  it('uses the layers when a stage has been split', () => {
    expect(resolveStageArt([split, flatOnly], 0)).toEqual({
      kind: 'layers',
      body: 'body-0',
      backdrop: 'back-0',
      shadow: 'shadow-0',
      cloud,
    })
  })

  it('falls back to the flat picture when a stage has no split yet', () => {
    expect(resolveStageArt([split, flatOnly], 1)).toEqual({ kind: 'flat', picture: 'flat-1' })
  })

  it('falls back when any layer is missing', () => {
    const flat = { kind: 'flat', picture: 'f' }
    expect(resolveStageArt([{ flat: 'f', body: 'b' }], 0)).toEqual(flat)
    expect(resolveStageArt([{ flat: 'f', backdrop: 'k' }], 0)).toEqual(flat)
    expect(resolveStageArt([{ flat: 'f', body: 'b', backdrop: 'k' }], 0)).toEqual(flat)
    expect(resolveStageArt([{ ...split, cloud: undefined }], 0).kind).toBe('flat')
  })

  it('clamps the stage index to the stages there are', () => {
    expect(resolveStageArt([split, flatOnly], 7)).toEqual({ kind: 'flat', picture: 'flat-1' })
    expect(resolveStageArt([split, flatOnly], -3).kind).toBe('layers')
    expect(resolveStageArt([split, flatOnly], Number.NaN).kind).toBe('layers')
  })

  it('refuses an empty list', () => {
    expect(() => resolveStageArt([], 0)).toThrow()
  })
})

describe('STAGE_ART_NAMES', () => {
  it('has one art set per cloud stage', () => {
    expect(STAGE_ART_NAMES).toHaveLength(CLOUD_STAGE_DAYS.length)
  })
})
