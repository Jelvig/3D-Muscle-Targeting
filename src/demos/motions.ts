import type { JointName, Pose, Pt, View } from './rig'

/** Something drawn around the figure. `load` becomes whatever gear the user picked. */
export type Prop =
  | { kind: 'load'; at: JointName; both?: boolean; upsideDown?: boolean }
  | { kind: 'band'; from: Pt | JointName; to: JointName; only?: boolean }
  | { kind: 'bench'; x: number; y: number; w: number }
  | { kind: 'incline'; from: Pt; to: Pt }
  | { kind: 'box'; x: number; y: number; w: number }
  | { kind: 'wedge'; x: number }
  | { kind: 'wall'; x: number }
  | { kind: 'overheadBar'; at: Pt; wide?: boolean }
  | { kind: 'dipBar'; at: Pt }
  | { kind: 'table'; x: number; y: number }

export interface Motion {
  view: View
  base: Pose
  /** Key poses, each merged over `base`. */
  frames: Partial<Pose>[]
  /** `pingpong` goes there and back, `cycle` runs round in a loop, `hold` barely moves. */
  play?: 'pingpong' | 'cycle' | 'hold'
  /** Seconds for one full repetition. */
  seconds?: number
  bend?: { elbow?: number; elbow2?: number; knee?: number; knee2?: number }
  props?: Prop[]
}

const R = Math.PI / 180

/** Straight body between ankle and shoulder. `dir` is 1 facing down, -1 facing up. */
function straightBody(ankle: Pt, shoulderY: number, dir = 1): Pick<Pose, 'hip' | 't' | 'foot'> {
  const a = Math.asin((shoulderY - ankle[1]) / 1.335)
  const t = dir * (90 - a / R)
  return {
    hip: [ankle[0] + dir * 0.836 * Math.cos(a), ankle[1] + 0.836 * Math.sin(a)],
    t: [t, t],
    foot: ankle,
  }
}

/** Kneeling body tipping forward around the knees, for the Nordic curl. */
function fromKnees(angle: number): Pick<Pose, 'hip' | 't' | 'foot'> {
  return { hip: [0.42 * Math.sin(angle * R), 0.08 + 0.42 * Math.cos(angle * R)], t: [angle, angle], foot: [-0.415, 0.09] }
}

const stand: Pose = { hip: [0, 0.915], t: [0, 0], foot: [0, 0.08] }
const standFront: Pose = { hip: [0, 0.91], t: [0, 0], foot: [0.13, 0.08] }
const pushUp: Pose = { ...straightBody([-1.26, 0.12], 0.56), hand: [0.03, 0.06], toe: -62 } as Pose
const squatDown = { hip: [-0.27, 0.46] as Pt, t: [34, 34] as Pt }
const load: Prop = { kind: 'load', at: 'ha' }
const loadBoth: Prop = { kind: 'load', at: 'ha', both: true }

export const motions: Record<string, Motion> = {
  // ----- Pressing
  bench_press: {
    view: 'side',
    base: { hip: [0.12, 0.53], t: [-90, -90], hand: [-0.36, 1.07], foot: [0.6, 0.08] },
    frames: [{}, { hand: [-0.24, 0.68] }],
    props: [{ kind: 'bench', x: -0.62, y: 0.43, w: 0.86 }, load],
  },
  floor_press: {
    view: 'side',
    base: { hip: [0.12, 0.11], t: [-90, -90], arm: [180, 180], foot: [0.56, 0.08] },
    frames: [{}, { arm: [92, 176] }],
    props: [load],
  },
  push_up: { view: 'side', base: pushUp, frames: [{}, straightBody([-1.26, 0.12], 0.21)] },
  scap_push_up: {
    view: 'side',
    base: { ...pushUp, lift: 0 },
    frames: [{ lift: -0.02 }, { ...straightBody([-1.26, 0.12], 0.515), lift: 0.03 }],
  },
  decline_push_up: {
    view: 'side',
    base: { ...pushUp, ...straightBody([-1.29, 0.56], 0.56) } as Pose,
    frames: [{}, straightBody([-1.29, 0.56], 0.22)],
    props: [{ kind: 'box', x: -1.55, y: 0.45, w: 0.42 }],
  },
  pike_push_up: {
    view: 'side',
    base: { hip: [-0.42, 0.88], t: [128, 128], hand: [0.05, 0.06], foot: [-0.72, 0.13], toe: -40, head: 10 },
    frames: [{}, { hip: [-0.38, 0.8], t: [142, 142], hand: [0.05, 0.06] }],
  },
  dip: {
    view: 'side',
    base: { sh: [0.06, 1.54], t: [8, 8], hand: [0.05, 1.0], leg: [12, -62] },
    frames: [{}, { sh: [0.12, 1.2], t: [24, 24] }],
    props: [{ kind: 'dipBar', at: [0.05, 0.98] }],
  },
  band_press: {
    view: 'side',
    base: { hip: [0, 0.88], t: [6, 6], hand: [0.14, 1.24], foot: [0.24, 0.08], foot2: [-0.26, 0.1] },
    frames: [{}, { hand: [0.6, 1.3] }],
    props: [{ kind: 'band', from: [-0.95, 1.26], to: 'ha' }],
  },
  band_fly: {
    view: 'front',
    base: { ...standFront, hand: [0.66, 1.3], armScale: 1 },
    frames: [{}, { hand: [0.04, 1.27], armScale: 0.46 }],
    props: [{ kind: 'band', from: [0.95, 1.3], to: 'ha' }, { kind: 'band', from: [-0.95, 1.3], to: 'ha2' }],
  },
  shoulder_press: {
    view: 'front',
    base: { ...standFront, hand: [0.36, 1.5] },
    frames: [{}, { hand: [0.24, 1.92] }],
    bend: { elbow: -1 },
    props: [loadBoth],
  },
  bottoms_up_press: {
    view: 'front',
    base: { ...standFront, hand: [0.36, 1.46] },
    frames: [{}, { hand: [0.26, 1.86] }],
    bend: { elbow: -1 },
    props: [{ kind: 'load', at: 'ha', both: true, upsideDown: true }],
  },
  overhead_press: {
    view: 'side',
    base: { ...stand, hand: [0.13, 1.45] },
    frames: [{}, { hand: [0.03, 1.93] }],
    props: [load, { kind: 'band', from: 'an', to: 'ha', only: true }],
  },
  overhead_extension: {
    view: 'side',
    base: { ...stand, arm: [178, 178] },
    frames: [{}, { arm: [170, 305] }],
    props: [load],
  },
  kickback: {
    view: 'side',
    base: { hip: [-0.2, 0.83], t: [66, 66], arm: [-78, -4], foot: [0, 0.08] },
    frames: [{}, { arm: [-78, -80] }],
    props: [load],
  },
  pushdown: {
    view: 'side',
    base: { ...stand, t: [6, 6], arm: [6, 118] },
    frames: [{}, { arm: [4, 10] }],
    props: [{ kind: 'overheadBar', at: [0.34, 2.05] }, { kind: 'band', from: [0.34, 2.05], to: 'ha' }],
  },

  // ----- Arms
  curl: {
    view: 'side',
    base: { ...stand, arm: [2, 8] },
    frames: [{}, { arm: [10, 142] }],
    props: [load, { kind: 'band', from: 'an', to: 'ha', only: true }],
  },
  concentration_curl: {
    view: 'side',
    base: { hip: [-0.1, 0.53], t: [38, 44], foot: [0.36, 0.08], arm: [6, 10], arm2: [22, 60] },
    frames: [{}, { arm: [10, 138] }],
    props: [{ kind: 'bench', x: -0.34, y: 0.43, w: 0.42 }, load],
  },
  towel_curl: {
    view: 'side',
    base: { hip: [-0.1, 0.53], t: [2, 2], foot: [0.3, 0.08], foot2: [0.5, 0.2], arm: [12, 44] },
    frames: [{}, { arm: [14, 112], foot2: [0.44, 0.46] }],
    props: [{ kind: 'bench', x: -0.34, y: 0.43, w: 0.42 }, { kind: 'band', from: 'an2', to: 'ha' }],
  },
  wrist_curl: {
    view: 'side',
    base: { hip: [-0.1, 0.53], t: [18, 22], foot: [0.3, 0.08], arm: [8, 82], wrist: -55 },
    frames: [{}, { wrist: 48 }],
    props: [{ kind: 'bench', x: -0.34, y: 0.43, w: 0.42 }, load, { kind: 'band', from: 'an', to: 'ha', only: true }],
  },
  carry: {
    view: 'side',
    base: { hip: [0, 0.9], t: [1, 1], hand: [0.02, 0.87], foot: [0.24, 0.09], foot2: [-0.24, 0.12] },
    frames: [
      {},
      { hip: [0, 0.915], foot: [0, 0.08], foot2: [-0.04, 0.22] },
      { foot: [-0.24, 0.12], foot2: [0.24, 0.09] },
      { hip: [0, 0.915], foot: [-0.04, 0.22], foot2: [0, 0.08] },
    ],
    play: 'cycle',
    seconds: 1.6,
    props: [load],
  },
  dead_hang: {
    view: 'back',
    base: { sh: [0, 1.52], t: [0, 0], hand: [0.27, 2.04], leg: [5, 3], lift: 0.02 },
    frames: [{}, { lift: -0.01 }],
    play: 'hold',
    bend: { elbow: -1 },
    props: [{ kind: 'overheadBar', at: [0, 2.08], wide: true }],
  },

  // ----- Shoulders
  front_raise: { view: 'side', base: { ...stand, arm: [6, 10] }, frames: [{}, { arm: [86, 92] }], props: [load] },
  lateral_raise: {
    view: 'front',
    base: { ...standFront, arm: [8, 14] },
    frames: [{}, { arm: [84, 90] }],
    props: [loadBoth, { kind: 'band', from: 'an', to: 'ha', only: true }, { kind: 'band', from: 'an2', to: 'ha2', only: true }],
  },
  upright_row: {
    view: 'front',
    base: { ...standFront, hand: [0.2, 0.86] },
    frames: [{}, { hand: [0.2, 1.24] }],
    props: [loadBoth],
  },
  scaption: { view: 'front', base: { ...standFront, arm: [8, 8] }, frames: [{}, { arm: [92, 96] }], props: [loadBoth] },
  incline_row: {
    view: 'side',
    base: { hip: [-0.18, 0.62], t: [48, 48], hand: [0.24, 0.42], foot: [-0.52, 0.12], toe: -30 },
    frames: [{}, { hand: [0.14, 0.76] }],
    props: [{ kind: 'incline', from: [-0.12, 0.42], to: [0.42, 0.86] }, load],
  },
  rear_lateral_raise: {
    view: 'back',
    base: { hip: [0, 0.54], t: [0, 0], torsoScale: 0.6, hand: [0.22, 0.34], foot: [0.16, 0.08], legScale: 0.62 },
    frames: [{}, { hand: [0.7, 0.92] }],
    props: [{ kind: 'bench', x: -0.26, y: 0.44, w: 0.52 }, loadBoth],
  },
  pull_apart: {
    view: 'back',
    base: { ...standFront, hand: [0.16, 1.34], armScale: 0.42 },
    frames: [{}, { hand: [0.7, 1.36], armScale: 1 }],
    props: [{ kind: 'band', from: 'ha2', to: 'ha' }],
  },
  face_pull: {
    view: 'side',
    base: { ...stand, t: [-2, -2], hand: [0.5, 1.46] },
    frames: [{}, { hand: [0.14, 1.56] }],
    bend: { elbow: -1 },
    props: [{ kind: 'band', from: [1.0, 1.52], to: 'ha' }],
  },
  prone_y_raise: {
    view: 'side',
    base: { hip: [-0.2, 0.12], t: [90, 89], arm: [92, 92], leg: [-90, -90], head: 0 },
    frames: [{}, { t: [89, 85], arm: [118, 120] }],
    props: [load],
  },
  side_lying_er: {
    view: 'front',
    base: { hip: [0.1, 0.17], t: [-88, -88], arm: [86, 180], arm2: [-100, -160], foreScale: -0.3, leg: [88, 88], leg2: [84, 96] },
    frames: [{}, { foreScale: 1 }],
    props: [{ kind: 'load', at: 'ha' }],
  },
  band_er: {
    view: 'front',
    base: { ...standFront, arm: [6, 92], arm2: [-6, -4], foreScale: -0.55 },
    frames: [{}, { foreScale: 0.95 }],
    props: [{ kind: 'band', from: [-0.8, 1.05], to: 'ha' }],
  },

  // ----- Pulling
  pull_up: {
    view: 'back',
    base: { sh: [0, 1.52], t: [0, 0], hand: [0.3, 2.03], leg: [6, 2] },
    frames: [{}, { sh: [0, 1.9] }],
    bend: { elbow: -1 },
    props: [{ kind: 'overheadBar', at: [0, 2.08], wide: true }],
  },
  bent_row: {
    view: 'side',
    base: { hip: [-0.2, 0.82], t: [62, 62], hand: [0.24, 0.52], foot: [0, 0.08] },
    frames: [{}, { hand: [0.06, 0.82] }],
    props: [load],
  },
  single_arm_row: {
    view: 'side',
    base: { hip: [-0.24, 0.82], t: [76, 76], hand: [0.24, 0.42], hand2: [0.44, 0.51], foot: [-0.12, 0.08], foot2: [-0.4, 0.08] },
    frames: [{}, { hand: [0.04, 0.8] }],
    props: [{ kind: 'bench', x: 0.3, y: 0.44, w: 0.5 }, load],
  },
  inverted_row: {
    view: 'side',
    base: { ...straightBody([1.26, 0.12], 0.32, -1), hand: [-0.03, 0.84], toe: 20 } as Pose,
    frames: [{}, straightBody([1.26, 0.12], 0.64, -1)],
    props: [{ kind: 'table', x: -0.03, y: 0.86 }],
  },
  band_pulldown: {
    view: 'side',
    base: { hip: [0, 0.5], t: [4, 4], leg: [0, -88], hand: [0.22, 1.47] },
    frames: [{}, { hand: [0.12, 1.02] }],
    props: [{ kind: 'overheadBar', at: [0.32, 2.0] }, { kind: 'band', from: [0.32, 2.0], to: 'ha' }],
  },
  band_row: {
    view: 'side',
    base: { hip: [-0.2, 0.12], t: [3, 3], foot: [0.6, 0.12], toe: 18, hand: [0.3, 0.48] },
    frames: [{}, { t: [-3, -3], hand: [-0.08, 0.38] }],
    props: [{ kind: 'band', from: 'to', to: 'ha' }],
  },
  shrug: { view: 'back', base: { ...standFront, arm: [5, 5], lift: 0 }, frames: [{}, { lift: 0.075 }], props: [loadBoth] },

  // ----- Core
  bicycle_crunch: {
    view: 'side',
    base: { hip: [0, 0.11], t: [-88, -52], handRel: [-0.06, 0.16], foot: [0.18, 0.5], foot2: [0.8, 0.22], head: 14 },
    frames: [{}, { foot: [0.8, 0.22], foot2: [0.18, 0.5] }],
    bend: { elbow: -1 },
    seconds: 2.4,
  },
  captains_chair: {
    view: 'side',
    base: { sh: [0, 1.54], t: [0, 0], hand: [0.02, 1.0], leg: [2, -4] },
    frames: [{}, { t: [-22, 4], leg: [104, 24] }],
    props: [{ kind: 'dipBar', at: [0.02, 0.98] }],
  },
  hanging_knee_raise: {
    view: 'side',
    base: { sh: [0, 1.52], t: [0, 0], hand: [0.02, 2.02], leg: [2, -4] },
    frames: [{}, { t: [-24, 0], leg: [106, 24] }],
    props: [{ kind: 'overheadBar', at: [0.02, 2.08] }],
  },
  reverse_crunch: {
    view: 'side',
    base: { sh: [-0.5, 0.11], t: [-90, -90], leg: [172, 88], arm: [86, 88] },
    frames: [{}, { t: [-128, -94], leg: [218, 128] }],
  },
  plank: {
    view: 'side',
    base: { ...straightBody([-1.26, 0.12], 0.36), arm: [0, 90], toe: -62 } as Pose,
    frames: [{}, straightBody([-1.26, 0.12], 0.375)],
    play: 'hold',
  },
  side_plank: {
    view: 'front',
    base: { hip: [-0.05, 0.36], t: [72, 72], arm: [0, 84], arm2: [180, 180], foot: [-0.86, 0.09], foot2: [-0.84, 0.16] },
    frames: [{ hip: [-0.02, 0.24], t: [58, 66] }, {}],
  },
  rollout: {
    view: 'side',
    base: { hip: [-0.3, 0.48], t: [48, 56], foot: [-0.82, 0.09], hand: [0.18, 0.24], toe: -50 },
    frames: [{}, { hip: [-0.03, 0.3], t: [80, 86], hand: [0.94, 0.24] }],
    seconds: 4,
    props: [load],
  },
  russian_twist: {
    view: 'front',
    base: { hip: [0, 0.12], t: [0, 0], torsoScale: 0.86, foot: [0.13, 0.12], legScale: 0.4, hand: [0.34, 0.3], hand2: [0.26, 0.26] },
    frames: [{}, { hand: [-0.26, 0.26], hand2: [-0.34, 0.3] }],
    seconds: 2.6,
    props: [load],
  },
  pallof_press: {
    view: 'front',
    base: { ...standFront, hand: [0.03, 1.2], armScale: 1 },
    frames: [{}, { hand: [0.02, 1.26], armScale: 0.44 }],
    props: [{ kind: 'band', from: [-0.95, 1.2], to: 'ha' }],
  },
  superman: {
    view: 'side',
    base: { hip: [-0.2, 0.12], t: [90, 89], arm: [92, 92], leg: [-90, -90] },
    frames: [{}, { t: [84, 68], arm: [102, 102], leg: [-102, -104] }],
  },

  // ----- Hinge
  good_morning: {
    view: 'side',
    base: { ...stand, handRel: [0.1, -0.04] },
    frames: [{}, { hip: [-0.26, 0.86], t: [72, 72], handRel: [0.02, -0.1] }],
    props: [{ kind: 'band', from: 'an', to: 'neck' }],
  },
  deadlift: {
    view: 'side',
    base: { ...stand, hand: [0.09, 0.87] },
    frames: [{ hip: [-0.33, 0.56], t: [58, 58], hand: [0.09, 0.29] }, {}],
    props: [load],
  },
  rdl: {
    view: 'side',
    base: { ...stand, hand: [0.09, 0.87] },
    frames: [{}, { hip: [-0.28, 0.85], t: [74, 74], hand: [0.14, 0.45] }],
    props: [load],
  },
  single_leg_rdl: {
    view: 'side',
    base: { ...stand, foot2: [-0.05, 0.1], hand: [0.06, 0.87] },
    frames: [{}, { hip: [-0.12, 0.88], t: [80, 80], foot2: [-0.94, 0.86], hand: [0.37, 0.46] }],
    props: [load],
  },
  kb_swing: {
    view: 'side',
    base: { ...stand, t: [-3, -3], hand: [0.52, 1.3] },
    frames: [{ hip: [-0.28, 0.76], t: [62, 62], hand: [-0.1, 0.62] }, {}],
    seconds: 1.9,
    props: [load],
  },
  nordic: {
    view: 'side',
    base: { ...fromKnees(0), hand: [0.18, 0.86], toe: -40 } as Pose,
    frames: [{}, { ...fromKnees(62), hand: [0.92, 0.42] }],
    seconds: 4.4,
    props: [{ kind: 'bench', x: -0.62, y: 0.2, w: 0.24 }],
  },
  band_leg_curl: {
    view: 'side',
    base: { hip: [0.1, 0.12], t: [90, 88], leg: [-90, -90], arm: [94, 100] },
    frames: [{}, { leg: [-90, -196] }],
    props: [{ kind: 'band', from: [-1.35, 0.1], to: 'an' }],
  },
  hip_thrust: {
    view: 'side',
    base: { sh: [-0.42, 0.52], t: [-90, -90], foot: [0.46, 0.08], hand: [0.02, 0.6] },
    frames: [{ t: [-46, -56], hand: [-0.02, 0.36] }, {}],
    props: [
      { kind: 'bench', x: -0.78, y: 0.42, w: 0.4 },
      { kind: 'load', at: 'pelvis' },
      { kind: 'band', from: [0.02, 0], to: 'pelvis', only: true },
    ],
  },
  single_leg_bridge: {
    view: 'side',
    base: { sh: [-0.5, 0.11], t: [-112, -110], foot: [0.36, 0.08], leg2: [112, 112], arm: [86, 88] },
    frames: [{ t: [-90, -90], leg2: [106, 106] }, {}],
  },

  // ----- Squat and lunge
  step_up: {
    view: 'side',
    base: { hip: [0.32, 1.33], t: [2, 2], foot: [0.32, 0.5], foot2: [0.3, 0.5], handRel: [0.03, -0.54] },
    frames: [{ hip: [-0.04, 0.9], t: [16, 16], foot2: [-0.16, 0.1] }, {}],
    props: [{ kind: 'box', x: 0.14, y: 0.42, w: 0.5 }, load],
  },
  bulgarian_split_squat: {
    view: 'side',
    base: { hip: [0.02, 0.86], t: [6, 6], foot: [0.2, 0.08], foot2: [-0.62, 0.5], toe2: -70, handRel: [0.03, -0.54] },
    frames: [{}, { hip: [-0.12, 0.52], t: [18, 18] }],
    props: [{ kind: 'bench', x: -0.98, y: 0.42, w: 0.4 }, load],
  },
  reverse_lunge: {
    view: 'side',
    base: { ...stand, foot: [0.05, 0.08], foot2: [-0.03, 0.08], toe2: 0, handRel: [0.03, -0.54] },
    frames: [{}, { hip: [-0.27, 0.52], t: [8, 8], foot2: [-0.76, 0.14], toe2: -55 }],
    props: [load],
  },
  back_squat: {
    view: 'side',
    base: { ...stand, handRel: [0.04, 0.02] },
    frames: [{}, squatDown],
    props: [{ kind: 'load', at: 'neck' }],
  },
  goblet_squat: {
    view: 'side',
    base: { ...stand, handRel: [0.2, -0.14] },
    frames: [{}, { hip: [-0.22, 0.44], t: [22, 22] }],
    props: [load],
  },
  band_squat: {
    view: 'side',
    base: { ...stand, handRel: [0.1, -0.02] },
    frames: [{}, squatDown],
    props: [{ kind: 'band', from: 'an', to: 'ha' }],
  },
  bodyweight_squat: {
    view: 'side',
    base: { ...stand, handRel: [0.2, -0.46] },
    frames: [{}, { ...squatDown, handRel: [0.52, 0.02] }],
  },
  wall_sit: {
    view: 'side',
    base: { hip: [-0.4, 0.5], t: [0, 0], foot: [0.02, 0.08], handRel: [0.02, -0.5] },
    frames: [{}, { hip: [-0.4, 0.49] }],
    play: 'hold',
    props: [{ kind: 'wall', x: -0.53 }],
  },
  spanish_squat: {
    view: 'side',
    base: { ...stand, hip: [-0.04, 0.9], handRel: [0.42, -0.2] },
    frames: [{}, { hip: [-0.42, 0.5], t: [6, 6] }],
    props: [{ kind: 'band', from: [0.95, 0.52], to: 'kn' }],
  },
  decline_squat: {
    view: 'side',
    base: { hip: [-0.02, 1.02], t: [2, 2], foot: [-0.02, 0.2], toe: -22, foot2: [0.3, 0.3], handRel: [0.44, -0.14] },
    frames: [{}, { hip: [-0.2, 0.64], t: [12, 12], foot2: [0.5, 0.36] }],
    seconds: 4,
    props: [{ kind: 'wedge', x: -0.12 }],
  },
  sumo_squat: {
    view: 'front',
    base: { hip: [0, 0.8], t: [0, 0], foot: [0.42, 0.08], hand: [0.03, 0.78] },
    frames: [{}, { hip: [0, 0.5], hand: [0.03, 0.46] }],
    props: [load],
  },
  copenhagen: {
    view: 'front',
    base: { hip: [-0.05, 0.44], t: [80, 80], arm: [0, 84], arm2: [-100, -100], foot2: [-0.86, 0.5], foot: [-0.86, 0.38] },
    frames: [{ hip: [-0.02, 0.27], t: [62, 68], foot: [-0.84, 0.1] }, {}],
    props: [{ kind: 'bench', x: -1.12, y: 0.42, w: 0.42 }],
  },
  band_adduction: {
    view: 'front',
    base: { hip: [-0.06, 0.915], t: [0, 0], foot2: [-0.15, 0.08], foot: [0.44, 0.2], arm: [10, 10], arm2: [-38, 60] },
    frames: [{}, { foot: [-0.04, 0.14] }],
    props: [{ kind: 'band', from: [0.98, 0.1], to: 'an' }],
  },
  lateral_lunge: {
    view: 'front',
    base: { hip: [0, 0.76], t: [0, 0], foot: [0.46, 0.08], foot2: [-0.46, 0.08], handRel: [-0.15, -0.16] },
    frames: [{}, { hip: [0.32, 0.5], t: [-6, 6] }],
    props: [load],
  },

  // ----- Hip flexors
  leg_raise: {
    view: 'side',
    base: { hip: [0, 0.11], t: [-90, -90], leg: [92, 92], arm: [86, 88] },
    frames: [{}, { leg: [174, 172] }],
  },
  knee_drive: {
    view: 'side',
    base: { hip: [0, 0.915], t: [0, 0], leg: [0, 0], foot2: [0, 0.08], arm: [4, 10] },
    frames: [{}, { leg: [104, 6] }],
    props: [{ kind: 'load', at: 'to' }, { kind: 'band', from: [-0.6, 0.06], to: 'an', only: true }],
  },
  mountain_climber: {
    view: 'side',
    base: { ...pushUp, foot2: [-0.62, 0.24] } as Pose,
    frames: [{}, { foot: [-0.62, 0.24], foot2: [-1.26, 0.12] }],
    seconds: 1.4,
  },

  // ----- Calves and shins
  heel_drop: {
    view: 'side',
    base: { hip: [0, 1.12], t: [0, 0], foot: [0, 0.29], leg2: [8, -60], toe: -26, handRel: [0.4, -0.2] },
    frames: [{}, { hip: [0, 1.0], foot: [-0.01, 0.17], toe: 18 }],
    seconds: 4.4,
    props: [{ kind: 'box', x: 0.07, y: 0.2, w: 0.4 }, { kind: 'load', at: 'ha2' }],
  },
  calf_raise: {
    view: 'side',
    base: { hip: [0, 1.0], t: [0, 0], foot: [0, 0.17], toe: 18, handRel: [0.02, -0.54] },
    frames: [{}, { hip: [0, 1.12], foot: [0.01, 0.29], toe: -26 }],
    seconds: 4,
    props: [{ kind: 'box', x: 0.07, y: 0.2, w: 0.4 }, load],
  },
  seated_calf_raise: {
    view: 'side',
    base: { hip: [-0.38, 0.52], t: [2, 2], foot: [0.03, 0.08], toe: 0, handRel: [0.3, -0.34] },
    frames: [{}, { foot: [0.05, 0.18], toe: -34 }],
    props: [{ kind: 'bench', x: -0.64, y: 0.42, w: 0.42 }, { kind: 'load', at: 'kn' }],
  },
  band_calf_press: {
    view: 'side',
    base: { hip: [-0.2, 0.12], t: [-6, -6], leg: [92, 91], toe: 14, hand: [0.18, 0.42] },
    frames: [{}, { toe: -42 }],
    props: [{ kind: 'band', from: 'to', to: 'ha' }],
  },
  pogo_hop: {
    view: 'side',
    base: { hip: [0, 0.88], t: [2, 2], foot: [0, 0.1], toe: -8, leg2: [26, -70], arm: [-8, 62] },
    frames: [{}, { hip: [0, 1.05], foot: [0.01, 0.25], toe: -38, arm: [10, 80] }],
    seconds: 0.9,
  },
  tib_raise: {
    view: 'side',
    base: { hip: [-0.18, 0.89], t: [-7, 0], foot: [0.06, 0.08], toe: 0 },
    frames: [{}, { toe: 34 }],
    props: [{ kind: 'wall', x: -0.33 }],
  },
  band_dorsiflexion: {
    view: 'side',
    base: { hip: [-0.2, 0.12], t: [-14, -8], leg: [91, 91], toe: -40, hand: [-0.42, 0.06] },
    frames: [{}, { toe: 14 }],
    props: [{ kind: 'band', from: [1.25, 0.14], to: 'to' }],
  },
  weighted_toe_raise: {
    view: 'side',
    base: { hip: [-0.3, 0.84], t: [0, 0], leg: [90, 4], toe: -46, handRel: [0.04, -0.46] },
    frames: [{}, { toe: 12 }],
    props: [{ kind: 'box', x: -0.62, y: 0.74, w: 0.62 }, { kind: 'load', at: 'to' }],
  },
  heel_walk: {
    view: 'side',
    base: { hip: [0, 0.905], t: [0, 0], foot: [0.13, 0.08], foot2: [-0.13, 0.08], toe: 32 },
    frames: [
      {},
      { foot: [0, 0.08], foot2: [0, 0.15] },
      { foot: [-0.13, 0.08], foot2: [0.13, 0.08] },
      { foot: [0, 0.15], foot2: [0, 0.08] },
    ],
    play: 'cycle',
    seconds: 1.6,
  },
}
