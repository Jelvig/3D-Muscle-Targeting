/**
 * Side-view poses for movements where both sides of the body do the same thing. Each
 * motion gives a few key poses; limbs are solved with two-bone IK so hands stay on the
 * bar and feet stay on the floor. `body.ts` turns the result into a 3D body.
 *
 * Units are roughly metres, x points forward, y points up and the floor is y = 0.
 *
 * Limb angles are absolute degrees: 0 hangs straight down, 90 points forward.
 * Torso angles are degrees from upright, positive leaning forward.
 */
export type Pt = [number, number]

export interface Pose {
  /** Anchor the body at the hip or at the shoulder. */
  hip?: Pt
  sh?: Pt
  /** Lower and upper torso angle. */
  t: Pt
  hand?: Pt
  hand2?: Pt
  /** Hand position relative to the shoulder. */
  handRel?: Pt
  /** Hand position from the shoulder or hip, turning with the chest or pelvis. */
  handChest?: Pt
  handHip?: Pt
  arm?: Pt
  arm2?: Pt
  /** Which way the elbow points, for lifts where it swings round. */
  pole?: Pt
  foot?: Pt
  foot2?: Pt
  leg?: Pt
  leg2?: Pt
  /** Foot pitch in degrees, positive toes up. */
  toe?: number
  toe2?: number
  head?: number
  /** Shoulder shrug height. */
  lift?: number
  /** Hand angle relative to the forearm. */
  wrist?: number
}

export interface PlanarJoints {
  pelvis: Pt
  waist: Pt
  sh: Pt
  /** Near arm and leg, then the far ones. */
  arms: { target: Pt; el: Pt; wr: Pt; fk: boolean }[]
  /** `pitch` is from level, or from square to the shin when the foot hangs `free`. */
  legs: { kn: Pt; an: Pt; pitch: number; free: boolean }[]
}

/** Segment lengths of the anatomical model at demo scale. */
export const LEN = { lower: 0.205, upper: 0.311, arm: 0.294, fore: 0.262, thigh: 0.481, shank: 0.368 }

const rad = (d: number) => (d * Math.PI) / 180
const down = (d: number): Pt => [Math.sin(rad(d)), -Math.cos(rad(d))]
const up = (d: number): Pt => [Math.sin(rad(d)), Math.cos(rad(d))]
const along = (p: Pt, d: Pt, k: number): Pt => [p[0] + d[0] * k, p[1] + d[1] * k]

/** Solve a two-bone limb. `side` picks which way the middle joint bends. */
function solve(a: Pt, target: Pt, l1: number, l2: number, side: number): [Pt, Pt] {
  let dx = target[0] - a[0]
  let dy = target[1] - a[1]
  const raw = Math.hypot(dx, dy) || 1e-6
  dx /= raw
  dy /= raw
  const d = Math.min(Math.max(raw, Math.abs(l1 - l2) + 0.02), l1 + l2 - 0.0005)
  const m = (d * d + l1 * l1 - l2 * l2) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - m * m)) * side
  return [
    [a[0] + dx * m + dy * h, a[1] + dy * m - dx * h],
    [a[0] + dx * d, a[1] + dy * d],
  ]
}

/** Mix two poses. Works on any object of numbers and number arrays with the same keys. */
export function lerpPose<T extends object>(a: T, b: T, k: number): T {
  const out: Record<string, unknown> = {}
  for (const [key, x] of Object.entries(a)) {
    const y = (b as Record<string, unknown>)[key] ?? x
    if (typeof x === 'number') out[key] = x + ((y as number) - x) * k
    else if (Array.isArray(x)) out[key] = x.map((v: number, i) => v + ((y as number[])[i]! - v) * k)
    else out[key] = x
  }
  return out as T
}

/** `elbow` and `elbow2` flip an elbow so it bends the other way. */
export function solvePlanar(p: Pose, bend: { elbow?: number; elbow2?: number } = {}): PlanarJoints {
  const uL = up(p.t[0])
  const uU = up(p.t[1])
  const pelvis = p.sh ? along(along(p.sh, uU, -LEN.upper), uL, -LEN.lower) : (p.hip ?? [0, 0.918])
  const waist = along(pelvis, uL, LEN.lower)
  const sh = along(waist, uU, LEN.upper + (p.lift ?? 0))

  const arm = (hand: Pt | undefined, ang: Pt | undefined, side: number) => {
    if (ang && !hand) {
      const el = along(sh, down(ang[0]), LEN.arm)
      const wr = along(el, down(ang[1]), LEN.fore)
      return { target: wr, el, wr, fk: true }
    }
    const turned = (o: Pt, [s, c]: Pt, from: Pt): Pt => [from[0] + o[0] * c + o[1] * s, from[1] - o[0] * s + o[1] * c]
    const target = p.handChest ? turned(p.handChest, uU, sh) : p.handHip ? turned(p.handHip, uL, pelvis) : hand ?? (p.handRel ? along(sh, p.handRel, 1) : along(sh, down(4), LEN.arm + LEN.fore))
    const [el, wr] = solve(sh, target, LEN.arm, LEN.fore, side)
    return { target, el, wr, fk: false }
  }

  const leg = (foot: Pt | undefined, ang: Pt | undefined, toe?: number) => {
    if (ang && !foot) {
      const kn = along(pelvis, down(ang[0]), LEN.thigh)
      const an = along(kn, down(ang[1]), LEN.shank)
      return { kn, an, pitch: toe ?? -15, free: true }
    }
    const [kn, an] = solve(pelvis, foot ?? [pelvis[0], 0.075], LEN.thigh, LEN.shank, -1)
    const free = (toe ?? 0) > 500
    // A foot well off the ground follows the shin instead of staying level.
    return { kn, an, pitch: free ? toe! - FOLLOW_SHIN - 25 : (toe ?? 0), free }
  }

  return {
    pelvis,
    waist,
    sh,
    arms: [
      arm(p.hand, p.arm, bend.elbow ?? 1),
      arm(p.hand2 ?? (p.arm2 ? undefined : p.hand), p.arm2 ?? p.arm, bend.elbow2 ?? bend.elbow ?? 1),
    ],
    legs: [leg(p.foot, p.leg, p.toe), leg(p.foot2 ?? (p.leg2 ? undefined : p.foot), p.leg2 ?? p.leg, p.toe2 ?? p.toe)],
  }
}

/** Use as `toe` or `toe2` when a foot placed by position hangs free. */
export const FOLLOW_SHIN = 999
/** The same with the toes pointed, for kneeling. */
export const POINTED = FOLLOW_SHIN - 45
