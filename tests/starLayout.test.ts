import { readFileSync } from 'node:fs'
import path from 'node:path'
import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { CLOUD_REACH, INTERIM_CLOUD } from '../utils/cloudArt'
import {
  FULL_SIZE_STARS_PER_KIND,
  HERO_HEIGHT_PER_WIDTH,
  STAR_CAP_PER_KIND,
  STAR_CLOUD_CLEARANCE_PT,
  STAR_GAP_PT,
  STAR_LAYOUT_WIDTH_PT,
  STAR_SIZE_PT,
  STAR_SKY,
  STAR_SLOTS,
  starField,
  starSizePt,
} from '../utils/dailyLoop'

/** The narrowest hero the app runs on (375 pt iPhones); wider ones only add room. */
const W = STAR_LAYOUT_WIDTH_PT
const H = W * HERO_HEIGHT_PER_WIDTH

function slotRadius(i: number): number {
  return starSizePt(i % 2 === 0 ? 'day' : 'craving', Math.floor(i / 2)) / 2
}

function toPt(s: { x: number; y: number }): [number, number] {
  return [(s.x / 100) * W, (s.y / 100) * H]
}

/** Alpha of an 8-bit RGBA, non-interlaced PNG (what cut-cloud-layers.py writes). */
function pngAlpha(file: string): { width: number; height: number; alpha: Uint8Array } {
  const buf = readFileSync(file)
  let pos = 8
  let width = 0
  let height = 0
  const idat: Buffer[] = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos)
    const type = buf.toString('ascii', pos + 4, pos + 8)
    const data = buf.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error('expected 8-bit RGBA')
    } else if (type === 'IDAT') idat.push(data)
    pos += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * 4
  const out = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? out[y * stride + x - 4] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0
      let v = row[x]
      if (filter === 1) v += a
      else if (filter === 2) v += b
      else if (filter === 3) v += (a + b) >> 1
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      out[y * stride + x] = v & 0xff
    }
  }
  const alpha = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i++) alpha[i] = out[i * 4 + 3]
  return { width, height, alpha }
}

describe('star slots', () => {
  it('cover the cap of both kinds', () => {
    expect(STAR_SLOTS).toHaveLength(STAR_CAP_PER_KIND * 2)
    const full = starField({ closedDays: 500, cravingsBeaten: 500 })
    expect(full).toHaveLength(STAR_CAP_PER_KIND * 2)
  })

  it('are full size first, then smaller, and never change size', () => {
    const early = starField({ closedDays: 3, cravingsBeaten: 2 })
    const late = starField({ closedDays: 20, cravingsBeaten: 20 })
    for (const s of early) expect(late.find((l) => l.key === s.key)?.size).toBe(s.size)
    const day = (i: number) => late.find((s) => s.key === `d${i}`)?.size
    expect(day(0)).toBe(STAR_SIZE_PT.day.full)
    expect(day(FULL_SIZE_STARS_PER_KIND)).toBe(STAR_SIZE_PT.day.later)
  })

  it('stay in the sky band, inside the screen edges', () => {
    STAR_SLOTS.forEach((s, i) => {
      const r = slotRadius(i)
      const [x] = toPt(s)
      expect(s.x).toBeGreaterThanOrEqual(STAR_SKY.left)
      expect(s.x).toBeLessThanOrEqual(STAR_SKY.right)
      expect(s.y).toBeGreaterThanOrEqual(STAR_SKY.top)
      expect(s.y).toBeLessThanOrEqual(STAR_SKY.bottom)
      expect(x - r).toBeGreaterThan(0)
      expect(x + r).toBeLessThan(W)
    })
  })

  it('never touch each other, in points on the narrowest screen', () => {
    for (let i = 0; i < STAR_SLOTS.length; i++) {
      for (let j = i + 1; j < STAR_SLOTS.length; j++) {
        const [ax, ay] = toPt(STAR_SLOTS[i])
        const [bx, by] = toPt(STAR_SLOTS[j])
        const apart = Math.hypot(ax - bx, ay - by) - slotRadius(i) - slotRadius(j)
        expect(
          apart,
          `slots ${i} and ${j} are ${apart.toFixed(1)} pt apart`,
        ).toBeGreaterThanOrEqual(STAR_GAP_PT)
      }
    }
  })

  it('stay clear of the cloud at rest and at its highest and widest', () => {
    // Every stage's cloud body must pass this; add each new render here.
    const file = path.resolve(__dirname, '../assets/images/cloud/cloud-body.png')
    const { width, height, alpha } = pngAlpha(file)
    // The cloud's edge pixels (alpha above 5% with a clearer neighbour), in points.
    const solid = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < width && y < height && alpha[y * width + x] > 13
    const edge: [number, number][] = []
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!solid(x, y)) continue
        if (solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1)) continue
        edge.push([((x + 0.5) / width) * W, ((y + 0.5) / height) * H])
      }
    }
    expect(edge.length).toBeGreaterThan(500)
    const cx = INTERIM_CLOUD.contactX * W
    const cy = INTERIM_CLOUD.contactY * H
    const poses: { lift: number; stretch: number; widen: number }[] = []
    for (const lift of [0, CLOUD_REACH.liftPt]) {
      for (const stretch of [1, CLOUD_REACH.stretch]) {
        for (const widen of [1, CLOUD_REACH.widen]) poses.push({ lift, stretch, widen })
      }
    }
    STAR_SLOTS.forEach((s, i) => {
      const [px, py] = toPt(s)
      for (const pose of poses) {
        let nearest = Infinity
        let below = false
        for (const [ex, ey] of edge) {
          const qx = cx + (ex - cx) * pose.widen
          const qy = cy - (cy - ey) * pose.stretch - pose.lift
          nearest = Math.min(nearest, Math.hypot(px - qx, py - qy))
          if (Math.abs(px - qx) < 0.5 && qy < py) below = true
        }
        // Clear of the outline, and outside it (some edge above would mean
        // the star sits inside the cloud's shape).
        expect(below, `slot ${i} is inside the cloud`).toBe(false)
        expect(
          nearest - slotRadius(i),
          `slot ${i} at pose ${JSON.stringify(pose)}`,
        ).toBeGreaterThanOrEqual(STAR_CLOUD_CLEARANCE_PT)
      }
    })
  })
})
