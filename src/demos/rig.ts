/**
 * A small 2D mannequin. Each motion gives a few key poses; limbs are solved with
 * two-bone IK so hands stay on the bar and feet stay on the floor between them.
 *
 * Units are roughly metres, y points up and the floor is y = 0. In the side view the
 * figure faces +x. In the front and back views +x is the right of the screen.
 *
 * Limb angles are absolute degrees: 0 hangs straight down, 90 points to +x.
 * Torso angles are degrees from upright, positive leaning toward +x.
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
  arm?: Pt
  arm2?: Pt
  foot?: Pt
  foot2?: Pt
  leg?: Pt
  leg2?: Pt
  /** Foot pitch in degrees, positive toes up. */
  toe?: number
  toe2?: number
  head?: number
  /** Foreshortening for limbs that point toward or away from the viewer. */
  armScale?: number
  foreScale?: number
  legScale?: number
  torsoScale?: number
  /** Shoulder shrug height. */
  lift?: number
  /** Hand angle relative to the forearm. */
  wrist?: number
}

export type View = 'side' | 'front' | 'back'

export type JointName =
  | 'pelvis' | 'waist' | 'neck' | 'head'
  | 'sh' | 'el' | 'wr' | 'ha' | 'hp' | 'kn' | 'an' | 'to'
  | 'sh2' | 'el2' | 'wr2' | 'ha2' | 'hp2' | 'kn2' | 'an2' | 'to2'

export type Joints = Record<JointName, Pt>

export const LEN = { lower: 0.22, upper: 0.28, arm: 0.29, fore: 0.26, thigh: 0.42, shank: 0.42, foot: 0.17, hand: 0.07 }

const rad = (d: number) => (d * Math.PI) / 180
const down = (d: number): Pt => [Math.sin(rad(d)), -Math.cos(rad(d))]
const up = (d: number): Pt => [Math.sin(rad(d)), Math.cos(rad(d))]
export const along = (p: Pt, d: Pt, k: number): Pt => [p[0] + d[0] * k, p[1] + d[1] * k]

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

export function lerpPose(a: Pose, b: Pose, k: number): Pose {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(a) as (keyof Pose)[]) {
    const x = a[key]
    const y = b[key] ?? x
    out[key] = Array.isArray(x)
      ? x.map((v, i) => v + ((y as Pt)[i]! - v) * k)
      : (x as number) + ((y as number) - (x as number)) * k
  }
  return out as unknown as Pose
}

export function solvePose(p: Pose, view: View, bend: { elbow?: number; elbow2?: number; knee?: number; knee2?: number } = {}): Joints {
  const flat = view !== 'side'
  const ts = p.torsoScale ?? 1
  const lower = LEN.lower * ts
  const upper = LEN.upper * ts
  const uL = up(p.t[0])
  const uU = up(p.t[1])

  let pelvis: Pt
  if (p.sh) pelvis = along(along(p.sh, uU, -upper), uL, -lower)
  else pelvis = p.hip ?? [0, 0.91]
  const waist = along(pelvis, uL, lower)
  const neck = along(waist, uU, upper)
  const head = along(neck, up(p.t[1] + (p.head ?? 0)), 0.2)

  // Sideways axis of the body, only visible in the front and back views.
  const across = (t: number): Pt => [Math.cos(rad(t)), -Math.sin(rad(t))]
  const lift = p.lift ?? 0
  const sw = flat ? 0.19 : 0
  const hw = flat ? 0.095 : 0
  const shBase = along(neck, uU, lift - (flat ? 0.03 : 0.02))
  const sh = along(shBase, across(p.t[1]), sw)
  const sh2: Pt = flat ? along(shBase, across(p.t[1]), -sw) : [shBase[0] + 0.025, shBase[1] + 0.008]
  const hp = along(pelvis, across(p.t[0]), hw)
  const hp2: Pt = flat ? along(pelvis, across(p.t[0]), -hw) : [pelvis[0] + 0.02, pelvis[1]]

  const as = p.armScale ?? 1
  const l1 = LEN.arm * as
  const l2 = LEN.fore * as
  const ls = p.legScale ?? 1

  const arm = (s: Pt, target: Pt | undefined, ang: Pt | undefined, side: number, mirror: number, fs = 1) => {
    let el: Pt
    let wr: Pt
    if (ang) {
      el = along(s, down(ang[0] * mirror), l1)
      wr = along(el, down(ang[1] * mirror), l2 * fs)
    } else {
      const to = target ?? along(s, down(4 * mirror), l1 + l2)
      ;[el, wr] = solve(s, to, l1, l2, side)
    }
    const f = Math.atan2(wr[0] - el[0], -(wr[1] - el[1])) * (180 / Math.PI)
    const ha = along(wr, down(f + (p.wrist ?? 0)), LEN.hand * Math.max(0.4, Math.min(1, as)))
    return { el, wr, ha }
  }
  const mirrorPt = (q: Pt | undefined): Pt | undefined => (q && flat ? [2 * pelvis[0] - q[0], q[1]] : q)
  const rel = (s: Pt, sign: number): Pt | undefined =>
    p.handRel ? [s[0] + p.handRel[0] * sign, s[1] + p.handRel[1]] : undefined

  // Side view: elbows point behind the arm and knees point in front of the leg.
  // Front view: both point outward, away from the midline.
  const eSide = flat ? -1 : 1
  const kSide = -1
  const a1 = arm(sh, p.hand ?? rel(sh, 1), p.arm, (bend.elbow ?? 1) * eSide, 1, p.foreScale)
  const a2 = arm(
    sh2,
    p.hand2 ?? mirrorPt(p.hand) ?? rel(sh2, flat ? -1 : 1),
    p.hand2 ? undefined : (p.arm2 ?? p.arm),
    (bend.elbow2 ?? bend.elbow ?? 1) * (flat ? 1 : eSide),
    p.arm2 ? 1 : flat ? -1 : 1,
    p.arm2 ? 1 : p.foreScale,
  )

  const leg = (h: Pt, target: Pt | undefined, ang: Pt | undefined, side: number, mirror: number, toe: number) => {
    let kn: Pt
    let an: Pt
    if (ang) {
      kn = along(h, down(ang[0] * mirror), LEN.thigh * ls)
      an = along(kn, down(ang[1] * mirror), LEN.shank * ls)
    } else {
      ;[kn, an] = solve(h, target ?? [h[0], 0.08], LEN.thigh * ls, LEN.shank * ls, side)
    }
    let dir: Pt
    if (flat) dir = [0.35 * mirror, -0.45]
    else {
      // Feet on or near the ground stay flat; free feet follow the shin.
      const s = Math.atan2(an[0] - kn[0], -(an[1] - kn[1])) * (180 / Math.PI)
      const base = ang ? s + 78 : 74
      dir = down(base + toe)
    }
    return { kn, an, to: along(an, dir, LEN.foot) }
  }
  const g1 = leg(hp, p.foot, p.leg, (bend.knee ?? 1) * kSide, 1, p.toe ?? 0)
  const g2 = leg(
    hp2,
    p.foot2 ?? (p.leg2 ? undefined : mirrorPt(p.foot)),
    p.foot2 ? undefined : (p.leg2 ?? (p.foot ? undefined : p.leg)),
    (bend.knee2 ?? bend.knee ?? 1) * (flat ? 1 : kSide),
    p.leg2 ? 1 : flat ? -1 : 1,
    p.toe2 ?? p.toe ?? 0,
  )

  return {
    pelvis, waist, neck, head,
    sh, el: a1.el, wr: a1.wr, ha: a1.ha,
    sh2, el2: a2.el, wr2: a2.wr, ha2: a2.ha,
    hp, kn: g1.kn, an: g1.an, to: g1.to,
    hp2, kn2: g2.kn, an2: g2.an, to2: g2.to,
  }
}
