/**
 * Works out where every bone of the anatomical body goes for a pose.
 * World axes: +x is the body's own left, +y is up, +z is forward.
 */
import { Matrix4, Quaternion, Vector3 } from 'three'
import { solvePlanar, type Pose, type Pt } from './rig'
import S from './skeleton.json'

export type P3 = [number, number, number]

/**
 * A pose with full 3D positions, for movements that go sideways or twist. `hand` and `foot`
 * are the body's left. The right side mirrors them unless `hand2` or `foot2` is given.
 */
export interface FreePose {
  hip: P3
  /** Forward lean of the lower and upper torso, in degrees. */
  lean: Pt
  /** Lean toward the body's left, lower and upper. */
  tilt: Pt
  /** Turn of the chest toward the body's left. */
  twist: number
  /** Wrist position. */
  hand: P3
  hand2?: P3
  /** Which way the elbow points. */
  elbow: P3
  elbow2?: P3
  /** Ankle position, or `leg` for thigh and shin angles when the legs hang. */
  foot?: P3
  foot2?: P3
  leg?: Pt
  knee: P3
  knee2?: P3
  toe: number
  turnout: number
  lift: number
  wrist: number
  /** When 1, hand positions are relative to the chest and turn with it. */
  chestHands: number
}

export interface Style {
  /** Degrees from palms up (0) through palms facing in (90) to palms down (180). */
  palm?: number
  /** Half the distance between the hands. Free poses use it in place of the sideways hand position. */
  width?: number
  /** The same for the far hand in planar poses, when it is somewhere else. */
  width2?: number
  /** How far the elbows point out to the sides in planar poses, from 0 to 1. */
  flare?: number
  /** Finger curl from 0 (open) to 1 (closed). */
  grip?: number
  bend?: { elbow?: number; elbow2?: number }
  /**
   * `bar` closes the hand square around a handle, `flat` lays the palm down on a surface and
   * `edge` hooks straight fingers over a table top, and `loose` follows the forearm. Closed hands in planar poses hold a bar unless told otherwise.
   */
  hold?: 'bar' | 'flat' | 'edge' | 'loose'
  /** Another hold for the second hand: the far one in planar poses, `hand2` in free ones. */
  hold2?: Style['hold']
  /** The hand position is where the handle is, and not the wrist. For bars that do not move. */
  fixed?: boolean
  /** Which way flat hands point, [sideways, forward]. */
  fingers?: Pt
}

export interface Side {
  shoulder: Vector3
  elbow: Vector3
  wrist: Vector3
  /** Middle of the closed hand, the way a held bar runs, and the way the fingers point. */
  grip: Vector3
  gripAxis: Vector3
  handDir: Vector3
  /** The way the palm faces. */
  palmN: Vector3
  hip: Vector3
  knee: Vector3
  ankle: Vector3
  toe: Vector3
}

export interface BodyState {
  /** Position and rotation for each bone, in the order of `skeleton.json`. */
  bones: { p: Vector3; q: Quaternion }[]
  left: Side
  right: Side
  pelvis: Vector3
  pelvisQ: Quaternion
  neck: Vector3
  head: Vector3
  chestQ: Quaternion
}

const v = (a: number[]) => new Vector3(a[0], a[1], a[2])
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const rad = Math.PI / 180
const mirror = (p: P3): P3 => [-p[0], p[1], p[2]]

type PointName = 'hipCentre' | 'waist' | 'neck' | 'shoulder' | 'elbow' | 'wrist' | 'knuckle' | 'finger' | 'hip' | 'knee' | 'ankle' | 'ball'

/** Rest position of a joint at demo scale. `side` is 1 for the body's left. */
export function rest(name: PointName, side = 1): Vector3 {
  const p = v(S[name]).multiplyScalar(S.scale)
  p.x *= side
  return p
}

const restDir = (a: PointName, b: PointName, side: number) => rest(b, side).sub(rest(a, side)).normalize()

/** Height of the wrist above a surface the palm lies flat on. */
export const FLAT = 0.034
/** Middle of the closed hand, from the knuckles: back toward the wrist and out from the palm. */
const GRIP_BACK = -0.03
const GRIP_OUT = 0.041

const ARM = rest('shoulder').distanceTo(rest('elbow'))
const FORE = rest('elbow').distanceTo(rest('wrist'))
const THIGH = rest('hip').distanceTo(rest('knee'))
const SHANK = rest('knee').distanceTo(rest('ankle'))

/** Rotation from the frame (d0, h0) to the frame (d1, h1). d is the bone, h its hinge. */
function frame(d0: Vector3, h0: Vector3, d1: Vector3, h1: Vector3): Quaternion {
  const basis = (d: Vector3, h: Vector3) => {
    const hinge = h.clone().addScaledVector(d, -h.dot(d)).normalize()
    return new Matrix4().makeBasis(d, hinge, new Vector3().crossVectors(d, hinge))
  }
  return new Quaternion().setFromRotationMatrix(basis(d1, h1).multiply(basis(d0, h0).transpose()))
}

/** Two-bone IK in 3D. Returns the middle joint and the reachable end. */
function reach(a: Vector3, target: Vector3, l1: number, l2: number, pole: Vector3): [Vector3, Vector3] {
  const line = target.clone().sub(a)
  const raw = line.length() || 1e-6
  line.divideScalar(raw)
  const d = Math.min(Math.max(raw, Math.abs(l1 - l2) + 0.02), l1 + l2 - 0.001)
  const m = (d * d + l1 * l1 - l2 * l2) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - m * m))
  const out = pole.clone().addScaledVector(line, -pole.dot(line))
  if (out.lengthSq() < 1e-6) out.set(0, 0, 1).addScaledVector(line, -line.z)
  out.normalize()
  return [a.clone().addScaledVector(line, m).addScaledVector(out, h), a.clone().addScaledVector(line, d)]
}

/** Follow the shortest path from rest to `d`, by way of `via` so that overhead arms never flip. */
function swing(parent: Quaternion, d0: Vector3, d: Vector3, via: Vector3): { half: Quaternion; full: Quaternion } {
  const local = d.clone().applyQuaternion(parent.clone().invert())
  const mid = d0.clone().add(local).addScaledVector(via, 0.12).normalize()
  const first = new Quaternion().setFromUnitVectors(d0, mid)
  const second = new Quaternion().setFromUnitVectors(mid, local)
  return { half: parent.clone().multiply(first), full: parent.clone().multiply(second).multiply(first) }
}

const smooth = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

/** Hinge direction of a limb: from its bend when it is bent, from its swing when it is straight. */
function hinge(upper: Vector3, lower: Vector3, full: Quaternion, sign: number): Vector3 {
  const bend = new Vector3().crossVectors(upper, lower).multiplyScalar(sign)
  const k = smooth(0.08, 0.4, bend.length())
  const straight = X.clone().applyQuaternion(full)
  if (k === 0) return straight
  const h = straight.multiplyScalar(1 - k).addScaledVector(bend.normalize(), k)
  return h.lengthSq() < 1e-4 ? bend : h.normalize()
}

interface LimbInput {
  shoulder: Vector3
  elbow: Vector3
  wrist: Vector3
  /** Bends the arm again for a new wrist position. */
  reachTo?: (wrist: Vector3) => [Vector3, Vector3]
  hip: Vector3
  knee: Vector3
  ankle: Vector3
  /** Hinge override for planar movements. */
  planar: boolean
  wristAngle: number
  /** Foot rotation: pitch in degrees, positive toes up, and turnout. */
  pitch: number
  turnout: number
  footFree: boolean
}

/** Hand rotation that keeps it square to a bar or flat on a surface, or null to follow the forearm. */
function holdHand(foreD: Vector3, hand0: Vector3, palm0: Vector3, s: number, wristAngle: number, style: Style & { palm: number }, across: Vector3): Quaternion | null {
  if (style.hold === 'loose') return null
  if (style.hold === 'flat') {
    const d = style.fingers ? new Vector3(style.fingers[0] * s, 0, style.fingers[1]) : new Vector3(foreD.x, 0, foreD.z)
    if (d.lengthSq() < 0.02) d.set(0, 0, 1)
    return frame(hand0, palm0, d.normalize(), new Vector3(0, -1, 0))
  }
  if (style.hold === 'edge') return frame(hand0, palm0, Y, new Vector3(0, 0, -1))
  const bent = foreD.clone().applyAxisAngle(across, -wristAngle * rad)
  if (style.palm > 60 && style.palm < 120) return frame(hand0, palm0, bent, across.clone().multiplyScalar(-s))
  const d = bent.clone().addScaledVector(across, -bent.dot(across)).normalize()
  return frame(hand0, palm0, d, new Vector3().crossVectors(across, d).multiplyScalar(style.palm >= 90 ? 1 : -1))
}

function build(
  pelvis: Vector3,
  pelvisQ: Quaternion,
  waist: Vector3,
  chestQ: Quaternion,
  headQ: Quaternion,
  limbs: { left: LimbInput; right: LimbInput },
  both: Required<Pick<Style, 'palm' | 'grip' | 'hold'>> & Style,
  /** Which side `hold2` is for. */
  second: number,
): BodyState {
  const neck = waist.clone().add(rest('neck').sub(rest('waist')).applyQuaternion(chestQ))
  const bones: BodyState['bones'] = [
    { p: pelvis, q: pelvisQ },
    { p: waist, q: pelvisQ.clone().slerp(chestQ, 0.5) },
    { p: waist, q: chestQ },
    { p: neck, q: headQ },
  ]

  const across = X.clone().applyQuaternion(chestQ)
  const side = (l: LimbInput, s: number): Side => {
    const style = s === second && both.hold2 ? { ...both, hold: both.hold2 } : both
    // Arm
    const arm0 = restDir('shoulder', 'elbow', s)
    const fore0 = restDir('elbow', 'wrist', s)
    const hand0 = restDir('wrist', 'knuckle', s)
    const palm0 = Z.clone().addScaledVector(hand0, -hand0.z).normalize()
    let { elbow, wrist } = l
    const held = () => holdHand(wrist.clone().sub(elbow).normalize(), hand0, palm0, s, l.wristAngle, style, across)
    if (style.fixed && l.reachTo) {
      // Move the wrist until the closed hand is around the bar.
      const offset = rest('knuckle', s).sub(rest('wrist', s)).addScaledVector(hand0, GRIP_BACK).addScaledVector(palm0, GRIP_OUT)
      for (let i = 0; i < 12; i++) {
        const at = l.wrist.clone().sub(offset.clone().applyQuaternion(held()!))
        ;[elbow, wrist] = l.reachTo(wrist.clone().lerp(at, 0.7))
      }
    }
    const armD = elbow.clone().sub(l.shoulder).normalize()
    const foreD = wrist.clone().sub(elbow).normalize()
    const via = l.planar ? Z : new Vector3(s * 0.8, 0, 0.6)
    const sw = swing(chestQ, arm0, armD, via)
    const h = l.planar ? hinge(armD, foreD, sw.full, -1).lerp(X, 0.5).normalize() : hinge(armD, foreD, sw.full, -1)
    const armQ = frame(arm0, X, armD, h)
    const foreQ = frame(fore0, X, foreD, h)
    const flex = new Quaternion().setFromAxisAngle(h, -l.wristAngle * rad)
    const handQ = held() ?? flex.multiply(new Quaternion().setFromAxisAngle(foreD, style.palm * rad * s)).multiply(foreQ)
    // The forearm takes up part of the turn of the hand.
    const roll = handQ.clone().multiply(foreQ.clone().invert())
    let twist = 2 * Math.atan2(roll.x * foreD.x + roll.y * foreD.y + roll.z * foreD.z, roll.w) * s
    while (twist > 1.4 * Math.PI) twist -= 2 * Math.PI
    while (twist < -0.6 * Math.PI) twist += 2 * Math.PI
    const place = (from: Vector3, q: Quaternion, a: PointName, b: PointName) => from.clone().add(rest(b, s).sub(rest(a, s)).applyQuaternion(q))
    const knuckle = place(wrist, handQ, 'wrist', 'knuckle')
    const curl = (deg: number) => new Quaternion().setFromAxisAngle(X, -deg * rad)
    const fingerQ = handQ.clone().multiply(curl(style.hold === 'flat' ? 0 : style.hold === 'edge' ? 85 : 8 + 60 * style.grip))
    const finger = place(knuckle, fingerQ, 'knuckle', 'finger')
    const tipQ = fingerQ.clone().multiply(curl(style.hold === 'flat' || style.hold === 'edge' ? 0 : 6 + 44 * style.grip))
    const palmN = palm0.clone().applyQuaternion(handQ)
    const handDir = hand0.clone().applyQuaternion(handQ)

    // Leg
    const thigh0 = restDir('hip', 'knee', s)
    const shank0 = restDir('knee', 'ankle', s)
    const thighD = l.knee.clone().sub(l.hip).normalize()
    const shankD = l.ankle.clone().sub(l.knee).normalize()
    const lsw = swing(pelvisQ, thigh0, thighD, Z)
    const lh = l.planar ? X : hinge(thighD, shankD, lsw.full, 1)
    const thighQ = frame(thigh0, X, thighD, lh)
    const shankQ = frame(shank0, X, shankD, lh)
    const pitch = new Quaternion().setFromAxisAngle(X, -l.pitch * rad)
    const footQ = l.footFree
      ? shankQ.clone().multiply(pitch)
      : new Quaternion().setFromAxisAngle(Y, l.turnout * rad * s).multiply(pitch)
    // Toes stay flat on the floor as the heel lifts.
    const toesQ = l.footFree ? footQ.clone() : footQ.clone().multiply(new Quaternion().setFromAxisAngle(X, Math.max(-60, Math.min(0, l.pitch)) * rad))
    const ball = place(l.ankle, footQ, 'ankle', 'ball')

    bones.push(
      { p: l.shoulder, q: sw.half },
      { p: l.shoulder, q: armQ },
      { p: elbow, q: armQ.clone().slerp(foreQ, 0.5) },
      { p: elbow, q: new Quaternion().setFromAxisAngle(foreD, twist * 0.5 * s).multiply(foreQ) },
      { p: wrist, q: handQ },
      { p: knuckle, q: fingerQ },
      { p: finger, q: tipQ },
      { p: l.hip, q: pelvisQ.clone().slerp(thighQ, 0.5) },
      { p: l.hip, q: thighQ },
      { p: l.knee, q: thighQ.clone().slerp(shankQ, 0.5) },
      { p: l.knee, q: shankQ },
      { p: l.ankle, q: footQ },
      { p: ball, q: toesQ },
    )
    return {
      shoulder: l.shoulder,
      elbow,
      wrist,
      grip: knuckle.clone().addScaledVector(handDir, GRIP_BACK).addScaledVector(palmN, GRIP_OUT),
      gripAxis: new Vector3().crossVectors(handDir, palmN).normalize(),
      handDir,
      palmN,
      hip: l.hip,
      knee: l.knee,
      ankle: l.ankle,
      toe: ball,
    }
  }

  const left = side(limbs.left, 1)
  const right = side(limbs.right, -1)
  return { bones, left, right, pelvis, pelvisQ, neck, head: neck.clone().add(new Vector3(0, 0.16, 0.02).applyQuaternion(headQ)), chestQ }
}

const joint = (at: Vector3, q: Quaternion, from: PointName, to: PointName, s: number) =>
  at.clone().add(rest(to, s).sub(rest(from, s)).applyQuaternion(q))

export function planarBody(pose: Pose, style: Style): BodyState {
  const j = solvePlanar(pose, style.bend)
  const to3 = (p: Pt, x = 0) => new Vector3(x, p[1], p[0])
  const about = (deg: number) => new Quaternion().setFromAxisAngle(X, deg * rad)
  const pelvisQ = about(pose.t[0])
  const chestQ = about(pose.t[1])
  const headQ = about(pose.t[1] + (pose.head ?? 0))
  const pelvis = to3(j.pelvis)
  const waist = joint(pelvis, pelvisQ, 'hipCentre', 'waist', 1)
  const lift = new Vector3(0, pose.lift ?? 0, 0).applyQuaternion(chestQ)

  const limb = (s: number, i: number): LimbInput => {
    const a = j.arms[i]!
    const l = j.legs[i]!
    const shoulder = joint(waist, chestQ, 'waist', 'shoulder', s).add(lift)
    let elbow: Vector3
    let wrist: Vector3
    let reachTo: LimbInput['reachTo']
    if (a.fk) {
      const inward = style.width === undefined ? 0 : (style.width - shoulder.x * s) / (ARM + FORE)
      const dir = (p: Pt, q: Pt) => to3(q).sub(to3(p)).normalize().add(new Vector3(inward * s, 0, 0)).normalize()
      elbow = shoulder.clone().addScaledVector(dir(j.sh, a.el), ARM)
      wrist = elbow.clone().addScaledVector(dir(a.el, a.wr), FORE)
    } else {
      const mid: Pt = [(j.sh[0] + a.wr[0]) / 2, (j.sh[1] + a.wr[1]) / 2]
      const pole = (pose.pole ? to3(pose.pole) : to3(a.el).sub(to3(mid)).normalize()).add(new Vector3(s * 1.6 * (style.flare ?? 0.12), 0, 0))
      reachTo = (to) => reach(shoulder, to, ARM, FORE, pole)
      ;[elbow, wrist] = [shoulder, to3(a.target, s * ((s > 0 ? style.width2 : undefined) ?? style.width ?? 0.19))]
      if (!style.fixed) [elbow, wrist] = reachTo(wrist)
      else elbow = reachTo(wrist)[0]
    }
    const hip = joint(pelvis, pelvisQ, 'hipCentre', 'hip', s)
    const x = hip.x
    const knee = hip.clone().add(to3(l.kn).sub(to3(j.pelvis)).normalize().multiplyScalar(THIGH))
    const ankle = knee.clone().add(to3(l.an).sub(to3(l.kn)).normalize().multiplyScalar(SHANK))
    knee.x = ankle.x = x
    return { shoulder, elbow, wrist, reachTo, hip, knee, ankle, planar: true, wristAngle: pose.wrist ?? 0, pitch: l.pitch, turnout: 6, footFree: l.free }
  }

  // The near side of a planar pose is the body's right, which faces the camera.
  return build(pelvis, pelvisQ, waist, chestQ, headQ, { right: limb(-1, 0), left: limb(1, 1) }, { ...style, palm: style.palm ?? 90, grip: style.grip ?? 1, hold: style.hold ?? ((style.grip ?? 1) > 0.7 ? 'bar' : 'loose') }, 1)
}

export function freeBody(pose: FreePose, style: Style): BodyState {
  const turn = (lean: number, tilt: number, twist: number) =>
    new Quaternion()
      .setFromAxisAngle(Z, -tilt * rad)
      .multiply(new Quaternion().setFromAxisAngle(X, lean * rad))
      .multiply(new Quaternion().setFromAxisAngle(Y, twist * rad))
  const pelvisQ = turn(pose.lean[0], pose.tilt[0], pose.twist * 0.25)
  const chestQ = turn(pose.lean[1], pose.tilt[1], pose.twist)
  const pelvis = v(pose.hip)
  const waist = joint(pelvis, pelvisQ, 'hipCentre', 'waist', 1)
  const chest = waist.clone().add(rest('shoulder').setX(0).sub(rest('waist')).applyQuaternion(chestQ))
  const lift = new Vector3(0, pose.lift, 0).applyQuaternion(chestQ)

  const limb = (s: number): LimbInput => {
    const main = s === 1
    const pick = (own: P3 | undefined, other: P3) => v(main ? other : (own ?? mirror(other)))
    const shoulder = joint(waist, chestQ, 'waist', 'shoulder', s).add(lift)
    const target = pick(pose.hand2, pose.hand)
    if (style.width !== undefined) target.x = s * style.width
    if (pose.chestHands) target.applyQuaternion(chestQ).add(chest)
    const pole = pick(pose.elbow2, pose.elbow)
    const reachTo = (to: Vector3) => reach(shoulder, to, ARM, FORE, pole)
    const [elbow, reached] = reachTo(target)
    const wrist = style.fixed ? target : reached
    const hip = joint(pelvis, pelvisQ, 'hipCentre', 'hip', s)
    let knee: Vector3
    let ankle: Vector3
    if (pose.leg && !pose.foot) {
      const dir = (deg: number) => new Vector3(s * 0.05, -Math.cos(deg * rad), Math.sin(deg * rad)).normalize()
      knee = hip.clone().addScaledVector(dir(pose.leg[0]), THIGH)
      ankle = knee.clone().addScaledVector(dir(pose.leg[1]), SHANK)
    } else {
      const foot = pose.foot ?? [0.12, 0.075, 0]
      ;[knee, ankle] = reach(hip, pick(pose.foot2, foot), THIGH, SHANK, pick(pose.knee2, pose.knee))
    }
    return { shoulder, elbow, wrist, reachTo, hip, knee, ankle, planar: false, wristAngle: pose.wrist, pitch: pose.toe, turnout: pose.turnout, footFree: !!pose.leg || Math.abs(pose.tilt[0]) > 55 }
  }

  return build(pelvis, pelvisQ, waist, chestQ, chestQ.clone().slerp(new Quaternion(), Math.abs(pose.tilt[1]) > 40 || pose.lean[1] > 50 ? 0 : 0.6), { left: limb(1), right: limb(-1) }, { ...style, palm: style.palm ?? 90, grip: style.grip ?? 1, hold: style.hold ?? 'loose' }, -1)
}
