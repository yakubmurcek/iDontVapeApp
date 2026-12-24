import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CLOUD_MOTION, CLOUD_REACH, INTERIM_CLOUD } from '../utils/cloudArt'
import {
  HERO_HEIGHT_PER_WIDTH,
  STAR_CLOUD_CLEARANCE_PT,
  STAR_LAYOUT_WIDTH_PT,
  STAR_SLOTS,
  starSizePt,
} from '../utils/dailyLoop'
import {
  BODY_BOTTOM,
  BODY_CENTRE_X,
  BODY_TOP,
  bodyRows,
  FREE_SOFT,
  heightOf,
  HERO_SOFT,
  type SoftPose,
  warp,
} from '../utils/softBody'
import { pngAlpha } from './pngAlpha'

const REST: SoftPose = { phase: 0, bend: 0, drag: 0, poke: 0, pokeV: 0.6, pokeSide: 0 }

/** Every pose at the ends of what the springs may ask for, and past them. */
function wildPoses(): SoftPose[] {
  const poses: SoftPose[] = []
  for (let phase = 0; phase < Math.PI * 2; phase += Math.PI / 4) {
    for (const bend of [-3, 0, 3]) {
      for (const drag of [-200, 0, 200]) {
        for (const poke of [-3, 3]) {
          for (const pokeV of [0.2, 0.9]) {
            for (const pokeSide of [-1, 1]) poses.push({ phase, bend, drag, poke, pokeV, pokeSide })
          }
        }
      }
    }
  }
  return poses
}

describe('heightOf', () => {
  it('runs from the foot to the top and never past them', () => {
    expect(heightOf(BODY_TOP)).toBe(1)
    expect(heightOf(BODY_BOTTOM)).toBe(0)
    expect(heightOf(0)).toBe(1)
    expect(heightOf(9999)).toBe(0)
  })
})

describe('warp', () => {
  it('keeps the foot in place, whatever the pose', () => {
    for (const pose of wildPoses()) {
      const w = warp(0, pose, FREE_SOFT)
      expect(w.dx).toBeCloseTo(0, 6)
      expect(w.dy).toBeCloseTo(0, 6)
    }
  })

  it('is seamless: a whole turn of the roll looks the same', () => {
    for (const v of [0, 0.3, 0.7, 1]) {
      const a = warp(v, { ...REST, phase: 1.1 }, FREE_SOFT)
      const b = warp(v, { ...REST, phase: 1.1 + Math.PI * 2 }, FREE_SOFT)
      expect(b.dx).toBeCloseTo(a.dx, 6)
      expect(b.sx).toBeCloseTo(a.sx, 6)
    }
  })

  it('bends smoothly: rows next to each other never step apart', () => {
    for (const { scale } of [{ scale: 92 / 474 }, { scale: 390 / 852 }]) {
      const rows = bodyRows(scale, 3)
      for (const limits of [FREE_SOFT, HERO_SOFT]) {
        for (const pose of wildPoses()) {
          for (let i = 1; i < rows.length; i++) {
            const middle = (r: (typeof rows)[number]) => heightOf((r.top + r.height / 2) / scale)
            const a = warp(middle(rows[i - 1]), pose, limits)
            const b = warp(middle(rows[i]), pose, limits)
            expect(Math.abs(a.dx - b.dx) * scale).toBeLessThan(1.6)
          }
        }
      }
    }
  })

  it('never narrows the cloud on Today, which would uncover the hole behind it', () => {
    for (const pose of wildPoses()) {
      for (let v = 0; v <= 1; v += 0.1) {
        expect(warp(v, pose, HERO_SOFT).sx).toBeGreaterThanOrEqual(1)
      }
    }
  })
})

describe('bodyRows', () => {
  it.each([92, 118, 150, 260, 390])('covers the whole body without a gap at %i pt', (size) => {
    const scale = size / 474
    const rows = bodyRows(scale, 3)
    expect(rows[0].top).toBeLessThanOrEqual(BODY_TOP * scale)
    const last = rows[rows.length - 1]
    expect(last.top + last.height).toBeGreaterThanOrEqual(BODY_BOTTOM * scale)
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].height).toBeGreaterThan(0)
      expect(rows[i].top).toBeLessThan(rows[i - 1].top + rows[i - 1].height)
      // On whole device pixels, or the picture jumps at the edge.
      expect(Math.abs(rows[i].top * 3 - Math.round(rows[i].top * 3))).toBeLessThan(1e-6)
    }
  })
})

describe('the soft cloud on Today', () => {
  // Every edge point in every pose against every star: slow on a busy machine.
  it('stays clear of every star at its highest, widest and most bent', () => {
    const W = STAR_LAYOUT_WIDTH_PT
    const H = W * HERO_HEIGHT_PER_WIDTH
    const file = path.resolve(__dirname, '../assets/images/cloud/cloud-body-blank.png')
    const { width, height, alpha } = pngAlpha(file)
    const solid = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < width && y < height && alpha[y * width + x] > 13
    const edge: [number, number][] = []
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x++) {
        if (solid(x, y) && !(solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1))) {
          edge.push([x, y])
        }
      }
    }
    expect(edge.length).toBeGreaterThan(200)
    // The whole-cloud motion around the bend (components/today/CloudHero.tsx):
    // a stretched hop, or a squash, each at the top of the breath.
    const { breath, hopStretch, squashWiden } = CLOUD_MOTION
    const lift = CLOUD_REACH.liftPt
    const hop = { sx: 1 + breath, sy: (1 + breath) * (1 + hopStretch), lift }
    const squash = { sx: (1 + breath) * (1 + squashWiden), sy: 1, lift }
    const cx = INTERIM_CLOUD.contactX * W
    const cy = INTERIM_CLOUD.contactY * H
    const worst = STAR_SLOTS.map(() => Infinity)
    for (const pose of wildPoses()) {
      for (const [ax, ay] of edge) {
        const w = warp(heightOf(ay), pose, HERO_SOFT)
        const x = ((BODY_CENTRE_X + (ax - BODY_CENTRE_X) * w.sx + w.dx) / width) * W
        const y = ((ay - w.dy) / height) * H
        for (const m of [hop, squash]) {
          const px = cx + (x - cx) * m.sx
          const py = cy - (cy - y) * m.sy - m.lift
          STAR_SLOTS.forEach((s, i) => {
            const d = Math.hypot((s.x / 100) * W - px, (s.y / 100) * H - py)
            if (d < worst[i]) worst[i] = d
          })
        }
      }
    }
    STAR_SLOTS.forEach((_, i) => {
      const r = starSizePt(i % 2 === 0 ? 'day' : 'craving', Math.floor(i / 2)) / 2
      expect(worst[i] - r, `slot ${i}`).toBeGreaterThanOrEqual(STAR_CLOUD_CLEARANCE_PT)
    })
  }, 30_000)
})
