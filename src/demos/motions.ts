import type { EquipmentId } from '../data/types'
import { FLAT, type FreePose, type P3, type Style } from './body'
import { FOLLOW_SHIN, POINTED, type Pose, type Pt } from './rig'

/** A place on the body that gear can attach to. `near` is the working side. */
export type Spot = 'hands' | 'near' | 'far' | 'neck' | 'hips' | 'knees' | 'nearFoot' | 'feet'

/** Something drawn around the body. Two-number points are [forward, up]. */
export type Prop =
  /** The gear being lifted. `single` is one weight in both hands, `each` one per hand or a bar. */
  | { kind: 'load'; at: 'each' | 'single' | 'near' | 'neck' | 'hips' | 'belt' | 'thighs' | 'toes'; upsideDown?: boolean; hang?: 'down' }
  /** A band or cable. `bar` joins both hands with a handle. `only` limits it to some gear. */
  | { kind: 'line'; from: Pt | P3 | 'feet'; to: Spot; bar?: number; only?: EquipmentId[] }
  | { kind: 'bench' | 'box'; x: number; y: number; w: number; wide?: number }
  | { kind: 'incline'; from: Pt; to: Pt }
  | { kind: 'wedge'; x: number }
  /** A padded bar that holds the ankles down. */
  | { kind: 'anchor'; x: number; y: number }
  | { kind: 'wall'; x: number }
  | { kind: 'overheadBar' }
  | { kind: 'dipBars' }
  | { kind: 'table'; x: number; y: number }
  // Parts of gym machines. The ones without a position stay with the body.
  /** A sloped pad or plate. */
  | { kind: 'slab'; from: Pt; to: Pt; wide?: number }
  /** The frame and its weight plates. */
  | { kind: 'stack'; x: number; high?: number }
  /** Pads that hold the back, the chest, the shoulders or the knees. */
  | { kind: 'pad'; at: 'back' | 'chest' | 'shoulders' | 'kneesOut' | 'kneesIn' | 'underKnees' }
  /** A round pad on the shins or behind the ankles, on an arm that turns at the knee. */
  | { kind: 'roller'; at: 'shins' | 'heels'; loose?: boolean }
  /** A round pad that stays put. */
  | { kind: 'bolster'; at: Pt }
  /** Handles on arms that turn around a fixed point. `swing` arms hang the handles from above. */
  | { kind: 'levers'; from: P3; swing?: boolean }
  /** The plate the feet push, sliding on rails. */
  | { kind: 'sled' }
  /** A bar on upright rails. */
  | { kind: 'smith' }

interface Shared {
  /** `pingpong` goes there and back, `cycle` runs round in a loop, `hold` barely moves. */
  play?: 'pingpong' | 'cycle' | 'hold'
  /** Seconds for one full repetition. */
  seconds?: number
  style?: Style
  props?: Prop[]
  /** The side to show first, when the machine hides the body from the other one. */
  view?: 'front' | 'back'
  /** When each frame is reached, from 0 to 1. For lifts with more than two stages. */
  times?: number[]
  /** Changes for one kind of gear, such as a barbell on the back in place of weights at the sides. */
  withGear?: Partial<Record<EquipmentId, { pose?: Partial<Pose> | Partial<FreePose>; style?: Style }>>
}

/** Both sides move alike, seen from the side. Key poses are merged over `base`. */
export interface PlanarMotion extends Shared {
  planar: true
  base: Pose
  frames: Partial<Pose>[]
}

/** Moves sideways or twists, so it is posed in full 3D. */
export interface FreeMotion extends Shared {
  planar: false
  base: FreePose
  frames: Partial<FreePose>[]
}

export type Motion = PlanarMotion | FreeMotion

const R = Math.PI / 180
const BODY = 1.365
const LEGS = 0.849

/** Straight body between ankle and shoulder. `dir` is 1 facing down, -1 facing up. */
function straightBody(ankle: Pt, shoulderY: number, dir = 1): Pick<Pose, 'hip' | 't' | 'foot'> {
  const a = Math.asin((shoulderY - ankle[1]) / BODY)
  const t = dir * (90 - a / R)
  return {
    hip: [ankle[0] + dir * LEGS * Math.cos(a), ankle[1] + LEGS * Math.sin(a)],
    t: [t, t],
    foot: ankle,
  }
}

/** Kneeling body tipping forward around the knees, for the Nordic curl. */
function fromKnees(angle: number): Pick<Pose, 'hip' | 't' | 'foot'> {
  return { hip: [0.48 * Math.sin(angle * R), 0.095 + 0.48 * Math.cos(angle * R)], t: [angle, angle], foot: [-0.365, 0.06] }
}

const stand: Pose = { hip: [0, 0.92], t: [0, 0], foot: [0, 0.075] }
const pushUp: Pose = { ...straightBody([-1.26, 0.13], 0.565), hand: [0.0, FLAT], toe: -58 } as Pose
const squatDown = { hip: [-0.27, 0.46] as Pt, t: [34, 34] as Pt }
const flatHands: Style = { palm: 180, grip: 0, hold: 'flat', fingers: [0.1, 1], flare: 0.45, width: 0.24 }
/** Palms on the floor or a bench beside the body. */
const palmsDown: Style = { palm: 175, grip: 0, hold: 'flat' }

// Stages of the lifts from the floor. Hand positions are the middle of the bar.
const floorPull = { hip: [-0.33, 0.55] as Pt, t: [60, 60] as Pt, hand: [0.1, 0.205] as Pt }
const kneePull = { hip: [-0.27, 0.77] as Pt, t: [42, 42] as Pt, hand: [0.1, 0.55] as Pt }
const tallPull = { hip: [0.03, 0.965] as Pt, t: [-4, -6] as Pt, foot: [0, 0.122] as Pt, toe: -35, lift: 0.05, hand: [0.13, 1.0] as Pt, pole: [-0.3, 0.9] as Pt }
// Bar on the front of the shoulders, elbows ahead of it and wrists bent back.
const racked = { pole: [0.6, -1] as Pt, wrist: 60 }
const rack = { ...racked, hand: [0.1, 1.44] as Pt }
const halfCatch = { hip: [-0.15, 0.74] as Pt, t: [8, 8] as Pt, ...racked, hand: [0.021, 1.237] as Pt }
const lowCatch = { hip: [-0.2, 0.44] as Pt, t: [18, 18] as Pt, ...racked, hand: [0.058, 0.9] as Pt }
const overhead = { wrist: 0, hand: [-0.01, 2.02] as Pt, pole: [0.4, -0.6] as Pt }
const dipDown = { hip: [-0.07, 0.83] as Pt, t: [3, 3] as Pt, ...racked, hand: [0.057, 1.34] as Pt }
const lifter: Pose = { ...stand, hand: [0.11, 0.83], toe: 0, lift: 0, pole: [-1, 0.2], wrist: 0 }
/** Bar work from the floor to the shoulders, with elbows that swing from high to in front. */
const barLift: Style = { palm: 175, hold: 'bar', fixed: true, width: 0.24, flare: 0.5 }

// One kettlebell in the near hand, with the other arm loose.
const oneArm: Pose = { ...stand, toe: 0, lift: 0, hand: [0.1, 0.85], arm2: [-8, 2], pole: [-1, 0.2] }
/** Halfway up a two-hand deadlift, with the bell clear of the knees. */
const bellPastKnees: Partial<Pose> = { hip: [-0.24, 0.76], t: [44, 44], hand: [0.27, 0.53] }
const bellFloor = { hip: [-0.32, 0.57] as Pt, t: [57, 57] as Pt, hand: [0.1, 0.25] as Pt, arm2: [10, 14] as Pt }
const bellBack = { hip: [-0.28, 0.78] as Pt, t: [60, 60] as Pt, hand: [-0.13, 0.62] as Pt, arm2: [-50, -40] as Pt }
const bellRack = { hand: [0.17, 1.46] as Pt, pole: [0.35, -1] as Pt }
const bellTop = { hand: [0.0, 2.03] as Pt, pole: [0.4, -0.6] as Pt }

const planar = (base: Pose, frames: Partial<Pose>[], props: Prop[] = [], rest: Shared = {}): PlanarMotion => ({ planar: true, base, frames, props, ...rest })

const standFree: FreePose = {
  hip: [0, 0.918, 0], lean: [0, 0], tilt: [0, 0], twist: 0,
  hand: [0.27, 0.9, 0.04], elbow: [0.3, -0.2, -1],
  foot: [0.13, 0.075, 0], knee: [0.15, 0, 1], toe: 0, turnout: 12, lift: 0, wrist: 0, chestHands: 0,
}
const { foot: _foot, ...hangFree } = { ...standFree, hip: [0, 1.0, 0] as P3, leg: [2, -14] as Pt, toe: -20 }
const seatFree: FreePose = { ...standFree, hip: [0, 0.52, -0.1], foot: [0.15, 0.075, 0.3] }

const free = (base: FreePose, frames: Partial<FreePose>[], props: Prop[] = [], rest: Shared = {}): FreeMotion => ({ planar: false, base, frames, props, ...rest })

const each: Prop = { kind: 'load', at: 'each' }
const single: Prop = { kind: 'load', at: 'single' }
const near: Prop = { kind: 'load', at: 'near' }
const underfoot: Prop = { kind: 'line', from: 'feet', to: 'hands', only: ['resistance_bands'] }
const seat: Prop = { kind: 'bench', x: -0.34, y: 0.42, w: 0.42 }
const freeSeat: Prop = { kind: 'bench', x: -0.3, y: 0.42, w: 0.4, wide: 0.42 }
const line = (from: Pt | P3, to: Spot, extra: { bar?: number; only?: EquipmentId[] } = {}): Prop => ({ kind: 'line', from, to, ...extra })

const PALMS_UP: Style = { palm: 0 }
/** Hands on a bar that stays put. */
const onBar = (palm: number, extra: Style = {}): Style => ({ palm, hold: 'bar', fixed: true, ...extra })
const PALMS_IN: Style = { palm: 90 }
const PALMS_DOWN: Style = { palm: 175 }
/** Weights hanging clear of the legs. */
const SIDES: Style = { palm: 90, width: 0.3 }
/** A barbell across the upper back, for moves that also work with weights at the sides. */
const onBack = { pose: { handChest: [-0.096, 0.1] as Pt }, style: onBar(175, { width: 0.36, flare: 0.5, bend: { elbow: -1 } }) }
/** Both palms around the top end of one dumbbell. */
const cupped: Style = { palm: 90, width: 0.102, grip: 0.15, hold: 'bar' }
const together = (palm = 90, width = 0.05): Style => ({ palm, width })
const planted = (extra: Style = {}): Style => ({ grip: 0.15, palm: 90, ...extra })

export const motions: Record<string, Motion> = {
  // ----- Pressing
  bench_press: planar(
    { hip: [0.12, 0.54], t: [-90, -90], hand: [-0.4, 1.07], foot: [0.62, 0.075] },
    [{}, { hand: [-0.28, 0.74] }],
    [{ kind: 'bench', x: -0.68, y: 0.42, w: 0.94 }, each],
    { style: { palm: 175, width: 0.3, flare: 0.75 } },
  ),
  close_bench_press: planar(
    { hip: [0.12, 0.54], t: [-90, -90], hand: [-0.4, 1.07], foot: [0.62, 0.075] },
    [{}, { hand: [-0.2, 0.74] }],
    [{ kind: 'bench', x: -0.68, y: 0.42, w: 0.94 }, each],
    { style: { palm: 175, width: 0.17, flare: 0.12 } },
  ),
  floor_press: planar(
    { hip: [0.12, 0.12], t: [-90, -90], hand: [-0.4, 0.65], foot: [0.56, 0.075] },
    [{}, { hand: [-0.2, 0.36] }],
    [each],
    { style: { palm: 175, width: 0.26, flare: 0.5 } },
  ),
  push_up: planar(pushUp, [{}, straightBody([-1.26, 0.13], 0.22)], [], { style: flatHands }),
  diamond_push_up: planar(pushUp, [{}, straightBody([-1.26, 0.13], 0.23)], [], { style: { ...flatHands, width: 0.07, flare: 0.2 } }),
  one_arm_push_up: planar(
    { ...pushUp, arm2: [-70, -128] },
    [{}, straightBody([-1.26, 0.13], 0.26)],
    [],
    { style: { ...flatHands, width: 0.14 } },
  ),
  scap_push_up: planar({ ...pushUp, lift: 0 }, [{}, { ...straightBody([-1.26, 0.13], 0.53) }], [], { style: flatHands }),
  decline_push_up: planar(
    { ...pushUp, ...straightBody([-1.29, 0.57], 0.565) } as Pose,
    [{}, straightBody([-1.29, 0.57], 0.24)],
    [{ kind: 'box', x: -1.6, y: 0.44, w: 0.42 }],
    { style: flatHands },
  ),
  pike_push_up: planar(
    { hip: [-0.44, 0.885], t: [128, 128], hand: [0.03, FLAT], foot: [-0.74, 0.13], toe: -45 },
    [{}, { hip: [-0.38, 0.82], t: [142, 142] }],
    [],
    { style: flatHands },
  ),
  handstand_push_up: planar(
    { sh: [0, 0.585], t: [183, 180], hand: [-0.03, FLAT], leg: [178, 176] },
    [{}, { sh: [-0.02, 0.35] }],
    [{ kind: 'wall', x: -0.27 }],
    { style: { ...flatHands, width: 0.26 } },
  ),
  dip: planar(
    { sh: [0.06, 1.6], t: [8, 8], hand: [0.04, 1.06], leg: [14, -76] },
    [{}, { sh: [0.13, 1.28], t: [26, 26] }],
    [{ kind: 'dipBars' }, { kind: 'load', at: 'belt' }],
    { style: onBar(90, { width: 0.27 }) },
  ),
  band_press: planar(
    { hip: [0, 0.88], t: [6, 6], hand: [0.2, 1.26], foot: [0.28, 0.075], foot2: [-0.3, 0.11], toe2: -20 },
    [{}, { hand: [0.55, 1.34] }],
    [line([-0.95, 1.3], 'hands')],
    { style: { palm: 175, width: 0.2, flare: 0.8 } },
  ),
  band_fly: free(
    { ...standFree, lean: [6, 8], hand: [0.66, 1.34, 0.16], elbow: [0.4, -0.6, -1] },
    [{}, { hand: [0.05, 1.26, 0.52] }],
    [line([0.95, 1.36, -0.3], 'near'), line([-0.95, 1.36, -0.3], 'far')],
    { style: { palm: 40 } },
  ),
  cable_crossover: free(
    { ...standFree, hip: [0, 0.9, -0.05], lean: [14, 20], hand: [0.62, 1.42, 0.24], elbow: [0.5, -0.3, -1], foot: [0.12, 0.075, 0.16], foot2: [-0.12, 0.075, -0.26] },
    [{}, { hand: [0.03, 0.98, 0.42] }],
    [line([1.0, 2.05, -0.1], 'near'), line([-1.0, 2.05, -0.1], 'far')],
    { style: { palm: 60 } },
  ),
  low_cable_fly: free(
    { ...standFree, hip: [0, 0.885, 0], lean: [4, 4], hand: [0.46, 0.98, 0.0], elbow: [0.4, -0.2, -1], foot: [0.12, 0.075, 0.12], foot2: [-0.12, 0.075, -0.22] },
    [{}, { hand: [0.05, 1.42, 0.48] }],
    [line([1.0, 0.12, -0.2], 'near'), line([-1.0, 0.12, -0.2], 'far')],
    { style: { palm: 20 } },
  ),
  shoulder_press: free(
    { ...standFree, hand: [0.4, 1.5, 0.05], elbow: [0.8, -1, 0.1] },
    [{}, { hand: [0.25, 1.96, 0.0] }],
    [each],
    { style: { palm: 160 } },
  ),
  bottoms_up_press: free(
    { ...standFree, hand: [0.32, 1.5, 0.14], elbow: [0.5, -1, 0.3] },
    [{}, { hand: [0.24, 1.95, 0.02] }],
    [{ kind: 'load', at: 'each', upsideDown: true }],
    { style: { palm: 90 } },
  ),
  overhead_press: planar(
    { ...stand, hand: [0.13, 1.47] },
    [{}, { hand: [0.02, 1.98] }],
    [each, underfoot],
    { style: { palm: 175, width: 0.25, flare: 0.35 } },
  ),
  overhead_extension: planar(
    { ...stand, arm: [176, 178] },
    [{}, { arm: [168, 300] }],
    [single],
    { style: together(90, 0.055), withGear: { dumbbells: { style: cupped } } },
  ),
  cable_overhead_extension: planar(
    { hip: [-0.05, 0.88], t: [26, 26], foot: [0.26, 0.075], foot2: [-0.34, 0.092], toe2: -20, arm: [142, 250] },
    [{}, { arm: [136, 134] }],
    [line([-1.0, 1.75], 'hands')],
    { style: together(90, 0.06) },
  ),
  kickback: planar(
    { hip: [-0.2, 0.84], t: [66, 66], arm: [-78, -4], foot: [0, 0.075] },
    [{}, { arm: [-78, -80] }],
    [each],
    { style: { palm: 90, width: 0.27 } },
  ),
  pushdown: planar(
    { ...stand, t: [8, 8], arm: [6, 118] },
    [{}, { arm: [4, 10] }],
    [line([0.42, 2.05], 'hands', { bar: 0.16 })],
    { style: { palm: 175, width: 0.12 } },
  ),
  rope_pushdown: planar(
    { ...stand, t: [10, 10], arm: [6, 118] },
    [{}, { arm: [2, 6] }],
    [line([0.42, 2.05], 'hands')],
    { style: { palm: 90, width: 0.09 } },
  ),

  // ----- Arms
  curl: planar(
    { ...stand, arm: [2, 8] },
    [{}, { arm: [10, 142] }],
    [each, underfoot, line([0.6, 0.1], 'hands', { bar: 0.26, only: ['cables'] })],
    { style: PALMS_UP },
  ),
  hammer_curl: planar(
    { ...stand, arm: [2, 8] },
    [{}, { arm: [10, 142] }],
    [each, line([0.6, 0.1], 'hands', { only: ['cables'] })],
    { style: { palm: 90, width: 0.28 } },
  ),
  behind_curl: planar(
    { ...stand, hip: [0.05, 0.9], t: [4, 4], foot: [0.28, 0.075], foot2: [-0.2, 0.09], toe2: -10, arm: [-26, -18], arm2: [2, 8] },
    [{}, { arm: [-14, 122] }],
    [line([-0.9, 0.1], 'near')],
    { style: PALMS_UP },
  ),
  concentration_curl: planar(
    { hip: [-0.1, 0.53], t: [38, 44], foot: [0.36, 0.075], arm: [6, 10], arm2: [22, 60] },
    [{}, { arm: [10, 130] }],
    [seat, near],
    { style: { palm: 0, width: 0.12 } },
  ),
  towel_curl: planar(
    { hip: [-0.1, 0.53], t: [2, 2], foot: [0.5, 0.2], foot2: [0.34, 0.075], arm: [12, 44] },
    [{}, { arm: [14, 112], foot: [0.44, 0.46] }],
    [seat, { kind: 'line', from: [0, 0], to: 'nearFoot', bar: -1 }],
    { style: { palm: 0, width: 0.12 } },
  ),
  wrist_curl: planar(
    { hip: [-0.1, 0.53], t: [22, 26], foot: [0.34, 0.075], arm: [14, 84], wrist: -55 },
    [{}, { wrist: 48 }],
    [seat, each, underfoot, line([1.0, 0.1], 'hands', { bar: 0.26, only: ['cables'] })],
    { style: { palm: 0, width: 0.13 } },
  ),
  carry: planar(
    { hip: [0, 0.89], t: [1, 1], hand: [0.02, 0.88], foot: [0.21, 0.075], foot2: [-0.21, 0.112], toe: 10, toe2: -30 },
    [
      {},
      { hip: [0, 0.915], foot: [0, 0.075], foot2: [-0.06, 0.24], toe: 0, toe2: -30 },
      { foot: [-0.21, 0.112], foot2: [0.21, 0.075], toe: -30, toe2: 10 },
      { hip: [0, 0.915], foot: [-0.06, 0.24], foot2: [0, 0.075], toe: -30, toe2: 0 },
    ],
    [each],
    { play: 'cycle', seconds: 1.6, style: { palm: 90, width: 0.3 } },
  ),
  dead_hang: free({ ...hangFree, hand: [0.27, 2.05, 0.02], lift: 0.02 }, [{}, { lift: -0.01 }], [{ kind: 'overheadBar' }], { play: 'hold', style: onBar(175) }),

  // ----- Shoulders
  front_raise: planar(
    { ...stand, arm: [16, 20] },
    [{}, { arm: [86, 92] }],
    [each, line([-0.75, 0.1], 'hands', { bar: 0.2, only: ['cables'] })],
    { style: { palm: 175, width: 0.2 } },
  ),
  lateral_raise: free(
    { ...standFree, hand: [0.27, 0.9, 0.06] },
    [{}, { hand: [0.7, 1.42, 0.1] }],
    [each, underfoot],
    { style: PALMS_IN },
  ),
  cable_lateral_raise: free(
    { ...standFree, hand: [0.02, 0.92, 0.2], hand2: [-0.28, 0.92, 0.06] },
    [{}, { hand: [0.7, 1.42, 0.1] }],
    [line([-0.95, 0.1, 0.12], 'near')],
    { style: PALMS_IN },
  ),
  upright_row: free(
    { ...standFree, hand: [0.24, 0.92, 0.14], elbow: [1, 0.6, -0.1] },
    [{}, { hand: [0.24, 1.24, 0.17] }],
    [each, line([0, 0.1, 0.6], 'hands', { bar: 0.32, only: ['cables'] })],
    { style: { palm: 175, hold: 'bar' } },
  ),
  scaption: free({ ...standFree, hand: [0.26, 0.9, 0.08] }, [{}, { hand: [0.6, 1.46, 0.32] }], [each], { style: { palm: 20 } }),
  incline_row: planar(
    { hip: [-0.18, 0.64], t: [48, 48], hand: [0.26, 0.44], foot: [-0.52, 0.12], toe: -35 },
    [{}, { hand: [0.2, 0.78] }],
    [{ kind: 'incline', from: [-0.1, 0.42], to: [0.46, 0.92] }, each],
    { style: { palm: 175, width: 0.34, flare: 1 } },
  ),
  rear_lateral_raise: free(
    { ...seatFree, hip: [0, 0.52, -0.16], lean: [62, 68], hand: [0.1, 0.34, 0.5], elbow: [0.5, 0.4, -0.6] },
    [{}, { hand: [0.68, 0.76, 0.4] }],
    [freeSeat, each],
    { style: PALMS_IN },
  ),
  pull_apart: free(
    { ...standFree, hand: [0.15, 1.38, 0.5], elbow: [0.6, -1, 0] },
    [{}, { hand: [0.7, 1.38, 0.14] }],
    [{ kind: 'line', from: [0, 0], to: 'hands', bar: -2 }],
    { style: PALMS_DOWN },
  ),
  cable_reverse_fly: free(
    { ...standFree, hand: [-0.06, 1.42, 0.5], elbow: [0.5, -0.8, 0] },
    [{}, { hand: [0.7, 1.4, 0.06] }],
    [line([-1.0, 1.5, 0.45], 'near'), line([1.0, 1.5, 0.45], 'far')],
    { style: PALMS_IN },
  ),
  face_pull: free(
    { ...standFree, lean: [-3, -3], hand: [0.09, 1.5, 0.5], elbow: [1, 0.2, -0.2] },
    [{}, { hand: [0.32, 1.6, 0.1] }],
    [line([0, 1.62, 1.1], 'hands')],
    { style: { palm: 160 } },
  ),
  prone_y_raise: planar(
    { hip: [-0.2, 0.142], t: [90, 89], arm: [92, 92], leg: [-92, -92], toe: -55 },
    [{}, { t: [89, 85], arm: [112, 114] }],
    [each],
    { style: { palm: 90, width: 0.32 } },
  ),
  side_lying_er: free(
    {
      ...standFree, hip: [0.1, 0.222, 0], tilt: [-88, -88], hand: [-0.13, 0.23, 0.23], elbow: [1, 0.1, -0.4],
      hand2: [-0.86, 0.02, 0.14], elbow2: [0, 0, 1], foot: [0.93, 0.24, 0.06], foot2: [0.9, 0.08, 0.1], knee: [0, 0, 1],
    },
    [{}, { hand: [-0.13, 0.62, 0.05] }],
    [near],
    { style: { palm: 90, grip: 0.8 } },
  ),
  band_er: free(
    { ...standFree, hand: [0.0, 1.14, 0.2], elbow: [0.4, -1, -0.8], hand2: [-0.28, 0.92, 0.04] },
    [{}, { hand: [0.44, 1.14, 0.12] }],
    [line([-0.9, 1.14, 0.2], 'near')],
    { style: PALMS_IN },
  ),

  // ----- Pulling
  pull_up: free(
    { ...hangFree, hand: [0.32, 2.05, 0.03], elbow: [1, -0.8, 0.1] },
    [{}, { hip: [0, 1.36, -0.04], lean: [-6, -10] }],
    [{ kind: 'overheadBar' }, { kind: 'load', at: 'belt' }],
    { style: onBar(175) },
  ),
  chin_up: free(
    { ...hangFree, hand: [0.17, 2.05, 0.05], elbow: [0.2, -0.6, 1] },
    [{}, { hip: [0, 1.36, -0.04], lean: [-6, -10] }],
    [{ kind: 'overheadBar' }],
    { style: onBar(0) },
  ),
  archer_pull_up: free(
    { ...hangFree, hand: [0.42, 2.03, 0.03], elbow: [1, -0.8, 0.1] },
    [{}, { hip: [0.24, 1.32, -0.04], lean: [-4, -8] }],
    [{ kind: 'overheadBar' }],
    { style: onBar(175) },
  ),
  pulldown: free(
    { ...seatFree, lean: [-4, -4], hand: [0.36, 1.5, 0.06], elbow: [1, -0.8, 0] },
    [{}, { lean: [-10, -14], hand: [0.36, 1.12, 0.1] }],
    [freeSeat, line([0, 2.15, 0.12], 'hands', { bar: 0.5 })],
    { style: { palm: 175, hold: 'bar' } },
  ),
  close_pulldown: free(
    { ...seatFree, lean: [-4, -4], hand: [0.13, 1.54, 0.1], elbow: [0.2, -0.6, 1] },
    [{}, { lean: [-10, -14], hand: [0.13, 1.1, 0.16] }],
    [freeSeat, line([0, 2.15, 0.16], 'hands', { bar: 0.24 })],
    { style: { palm: 0, hold: 'bar' } },
  ),
  straight_arm_pulldown: planar(
    { hip: [-0.12, 0.88], t: [20, 20], hand: [0.55, 1.52], foot: [0, 0.075] },
    [{}, { t: [12, 12], hand: [0.18, 0.88] }],
    [line([0.95, 2.05], 'hands', { bar: 0.3 })],
    { style: { palm: 175, width: 0.2 } },
  ),
  bent_row: planar(
    { hip: [-0.22, 0.83], t: [62, 62], hand: [0.26, 0.54], foot: [0, 0.075] },
    [{}, { hand: [0.06, 0.82] }],
    [each],
    { style: { palm: 175, width: 0.25, flare: 0.3 } },
  ),
  single_arm_row: planar(
    { hip: [-0.24, 0.83], t: [74, 74], hand: [0.26, 0.42], hand2: [0.44, 0.42 + FLAT], foot: [-0.12, 0.075], foot2: [-0.4, 0.075] },
    [{}, { hand: [0.04, 0.8] }],
    [{ kind: 'bench', x: 0.32, y: 0.42, w: 0.5 }, near],
    { style: { palm: 90, width: 0.24, width2: 0.08, hold2: 'flat' } },
  ),
  inverted_row: planar(
    { ...straightBody([1.26, 0.08], 0.34, -1), hand: [-0.008, 0.9], toe: 25 } as Pose,
    [{}, straightBody([1.26, 0.08], 0.64, -1)],
    [{ kind: 'table', x: -0.05, y: 0.93 }],
    { style: { palm: 0, hold: 'edge', width: 0.26, flare: 0.5 } },
  ),
  band_pulldown: planar(
    { hip: [0, 0.55], t: [4, 4], leg: [0, -88], toe: -72, hand: [0.24, 1.52] },
    [{}, { hand: [0.12, 1.06] }],
    [line([0.4, 2.05], 'hands')],
    { style: { palm: 90, width: 0.24, flare: 0.5 } },
  ),
  band_row: planar(
    { hip: [-0.2, 0.12], t: [3, 3], foot: [0.62, 0.085], toe: 18, hand: [0.28, 0.5] },
    [{}, { t: [-3, -3], hand: [-0.1, 0.42] }],
    [{ kind: 'line', from: 'feet', to: 'hands' }],
    { style: PALMS_IN },
  ),
  cable_row: planar(
    { hip: [-0.25, 0.42], t: [10, 12], foot: [0.5, 0.3], toe: 20, hand: [0.32, 0.72] },
    [{}, { t: [-4, -4], hand: [-0.08, 0.64] }],
    [{ kind: 'bench', x: -0.5, y: 0.31, w: 0.6 }, { kind: 'box', x: 0.71, y: 0.5, w: 0.05 }, line([1.15, 0.55], 'hands')],
    { style: { palm: 90, width: 0.07 } },
  ),
  wide_cable_row: planar(
    { hip: [-0.25, 0.42], t: [10, 12], foot: [0.5, 0.3], toe: 20, hand: [0.28, 0.82] },
    [{}, { t: [-4, -4], hand: [0.0, 0.8] }],
    [{ kind: 'bench', x: -0.5, y: 0.31, w: 0.6 }, { kind: 'box', x: 0.71, y: 0.5, w: 0.05 }, line([1.15, 0.62], 'hands', { bar: 0.45 })],
    { style: { palm: 175, width: 0.33, flare: 1 } },
  ),
  standing_cable_row: free(
    { ...standFree, hip: [0, 0.86, -0.02], lean: [8, 10], twist: -14, hand: [0.16, 1.2, 0.5], hand2: [-0.28, 0.9, 0.06], elbow: [0.25, -0.6, -1], foot: [0.13, 0.075, -0.24], foot2: [-0.13, 0.075, 0.24] },
    [{}, { twist: 14, hand: [0.24, 1.12, -0.06] }],
    [line([0.16, 1.15, 1.15], 'near')],
    { style: PALMS_IN },
  ),
  shrug: free(
    { ...standFree, hand: [0.3, 0.9, 0.12] },
    [{}, { lift: 0.06, hand: [0.3, 0.96, 0.12] }],
    [each, line([0, 0.1, 0.6], 'hands', { bar: 0.32, only: ['cables'] })],
    { style: { palm: 90, hold: 'bar' }, withGear: { barbells: { style: PALMS_DOWN }, cables: { style: PALMS_DOWN } } },
  ),

  // ----- Gym machines
  machine_chest_press: free(
    { ...seatFree, lean: [-8, -8], hand: [0.36, 0.98, 0.14], elbow: [0.8, -0.5, -0.6] },
    [{}, { hand: [0.25, 1.02, 0.44] }],
    [freeSeat, { kind: 'pad', at: 'back' }, { kind: 'stack', x: -0.62 }, { kind: 'levers', from: [0.46, 1.6, -0.2] }],
    { style: { palm: 175, hold: 'bar' } },
  ),
  pec_deck: free(
    { ...seatFree, lean: [-6, -6], hand: [0.68, 0.98, 0.12], elbow: [0.4, -0.7, -0.8] },
    [{}, { hand: [0.08, 1.0, 0.46] }],
    [freeSeat, { kind: 'pad', at: 'back' }, { kind: 'stack', x: -0.62 }, { kind: 'levers', from: [0.16, 1.55, -0.3], swing: true }],
    { style: { palm: 90 } },
  ),
  machine_rear_fly: free(
    { ...seatFree, lean: [4, 4], hand: [0.1, 1.02, 0.52], elbow: [0.8, -0.4, 0] },
    [{}, { hand: [0.7, 1.02, 0.02] }],
    [freeSeat, { kind: 'pad', at: 'chest' }, { kind: 'stack', x: 0.85 }, { kind: 'levers', from: [0.12, 1.55, 0.3], swing: true }],
    { style: { palm: 90 } },
  ),
  machine_shoulder_press: free(
    { ...seatFree, lean: [-6, -6], hand: [0.38, 1.12, 0.04], elbow: [0.7, -1, 0.1] },
    [{}, { hand: [0.26, 1.54, 0.0] }],
    [freeSeat, { kind: 'pad', at: 'back' }, { kind: 'stack', x: -0.7 }, { kind: 'levers', from: [0.46, 0.95, -0.62] }],
    { style: { palm: 160, hold: 'bar' } },
  ),
  machine_row: free(
    { ...seatFree, lean: [2, 2], hand: [0.2, 0.94, 0.46], elbow: [0.3, -0.5, -1] },
    [{}, { hand: [0.26, 0.86, 0.06] }],
    [freeSeat, { kind: 'pad', at: 'chest' }, { kind: 'stack', x: 0.85 }, { kind: 'levers', from: [0.34, 0.3, 0.62] }],
    { style: { palm: 90 } },
  ),
  assisted_pull_up: free(
    { ...hangFree, leg: [6, -84], toe: -40, hand: [0.32, 2.05, 0.03], elbow: [1, -0.8, 0.1] },
    [{}, { hip: [0, 1.36, -0.04], lean: [-6, -10] }],
    [{ kind: 'overheadBar' }, { kind: 'pad', at: 'underKnees' }, { kind: 'stack', x: 0.62 }],
    { style: onBar(175) },
  ),
  machine_crunch: planar(
    { hip: [-0.2, 0.52], t: [-4, -4], foot: [0.24, 0.075], handChest: [0.16, 0.06], pole: [0.8, -1], toe: 0 },
    [{}, { t: [10, 50] }],
    [seat, { kind: 'stack', x: -0.72 }, { kind: 'levers', from: [0.44, 0.95, -0.52] }, { kind: 'bolster', at: [0.34, 0.26] }],
    { style: { palm: 90, width: 0.24, flare: 0.3 } },
  ),
  back_extension: planar(
    { hip: [0.1, 0.95], t: [45, 45], foot: [-0.5, 0.35], toe: -45, handChest: [0.16, -0.1], pole: [0.6, -1] },
    [{}, { t: [92, 108] }],
    [{ kind: 'slab', from: [-0.09, 0.56], to: [0.14, 0.8], wide: 0.36 }, { kind: 'slab', from: [-0.675, 0.385], to: [-0.455, 0.165], wide: 0.4 }, { kind: 'roller', at: 'heels', loose: true }],
    { style: { palm: 90, width: 0.08, grip: 0.3, flare: 0.8 } },
  ),
  leg_press: planar(
    { hip: [-0.3, 0.34], t: [-50, -50], foot: [0.28, 0.92], toe: 135, handHip: [0.02, -0.02] },
    [{}, { foot: [0.03, 0.67] }],
    [{ kind: 'pad', at: 'back' }, { kind: 'slab', from: [-0.36, 0.2], to: [0.02, 0.26], wide: 0.4 }, { kind: 'sled' }],
    { style: { palm: 90, width: 0.27 } },
  ),
  hack_squat: planar(
    { hip: [-0.1, 1.0], t: [-24, -24], foot: [0.26, 0.2], toe: 14, handChest: [0.17, 0.02], pole: [0.8, -1] },
    [{}, { hip: [0.1, 0.55] }],
    [{ kind: 'pad', at: 'back' }, { kind: 'pad', at: 'shoulders' }, { kind: 'slab', from: [0.1, 0.065], to: [0.52, 0.17], wide: 0.6 }],
    { style: { palm: 90, width: 0.24 } },
  ),
  leg_extension: planar(
    { hip: [-0.2, 0.57], t: [-12, -12], leg: [88, -8], toe: 0, hand: [-0.2, 0.46] },
    [{}, { leg: [88, 80] }],
    [{ kind: 'bench', x: -0.42, y: 0.45, w: 0.54, wide: 0.4 }, { kind: 'pad', at: 'back' }, { kind: 'roller', at: 'shins' }, { kind: 'stack', x: -0.8 }],
    { style: { palm: 90, width: 0.27 } },
  ),
  seated_leg_curl: planar(
    { hip: [-0.2, 0.57], t: [-12, -12], leg: [88, 74], toe: 0, hand: [-0.2, 0.46] },
    [{}, { leg: [88, -28] }],
    [{ kind: 'bench', x: -0.42, y: 0.45, w: 0.46, wide: 0.4 }, { kind: 'pad', at: 'back' }, { kind: 'roller', at: 'heels' }, { kind: 'bolster', at: [0.12, 0.725] }, { kind: 'stack', x: -0.8 }],
    { style: { palm: 90, width: 0.27 } },
  ),
  lying_leg_curl: planar(
    { hip: [0.0, 0.782], t: [90, 88], leg: [-92, -92], toe: 0, hand: [0.66, 0.5], pole: [-0.2, -1] },
    [{}, { leg: [-92, -200] }],
    [{ kind: 'bench', x: -0.38, y: 0.63, w: 0.92, wide: 0.36 }, { kind: 'roller', at: 'heels' }, { kind: 'stack', x: 0.95 }],
    { style: { palm: 175, width: 0.22 } },
  ),
  machine_abduction: free(
    { ...seatFree, lean: [-10, -10], hand: [0.27, 0.5, -0.1], foot: [0.13, 0.16, 0.3], knee: [0, 1, 0.6], turnout: 6 },
    [{}, { foot: [0.44, 0.16, 0.2], turnout: 40 }],
    [freeSeat, { kind: 'pad', at: 'back' }, { kind: 'pad', at: 'kneesOut' }, { kind: 'stack', x: -0.68 }],
    { view: 'front', style: { palm: 90 } },
  ),
  machine_adduction: free(
    { ...seatFree, lean: [-10, -10], hand: [0.27, 0.5, -0.1], foot: [0.44, 0.16, 0.2], knee: [0, 1, 0.6], turnout: 40 },
    [{}, { foot: [0.15, 0.16, 0.3], turnout: 6 }],
    [freeSeat, { kind: 'pad', at: 'back' }, { kind: 'pad', at: 'kneesIn' }, { kind: 'stack', x: -0.68 }],
    { style: { palm: 90 } },
  ),
  machine_calf_raise: planar(
    { hip: [0, 1.055], t: [0, 0], foot: [0, 0.218], toe: 16, handChest: [0.24, -0.02], pole: [0.3, -1] },
    [{}, { hip: [0, 1.14], foot: [0.01, 0.296], toe: -28 }],
    [{ kind: 'box', x: 0.1, y: 0.18, w: 0.3 }, { kind: 'pad', at: 'shoulders' }, { kind: 'stack', x: 0.72, high: 1.85 }],
    { seconds: 4, style: { palm: 90, width: 0.16 } },
  ),
  smith_squat: planar(
    { ...stand, foot: [0.08, 0.075], handChest: [-0.096, 0.1] },
    [{}, { hip: [-0.235, 0.47], t: [22, 22] }],
    [{ kind: 'smith' }],
    { style: onBar(175, { width: 0.36, flare: 0.5, bend: { elbow: -1 } }) },
  ),

  // ----- Core
  bicycle_crunch: planar(
    { hip: [0, 0.12], t: [-86, -50], handRel: [-0.06, 0.2], foot: [0.18, 0.52], foot2: [0.82, 0.24], toe: FOLLOW_SHIN, head: 12 },
    [{}, { foot: [0.82, 0.24], foot2: [0.18, 0.52] }],
    [],
    { seconds: 2.4, style: { palm: 40, grip: 0.3, width: 0.12, flare: 1.5, bend: { elbow: -1 } } },
  ),
  captains_chair: planar(
    { sh: [0, 1.6], t: [0, 0], hand: [0.02, 1.06], leg: [2, -6] },
    [{}, { t: [-22, 4], leg: [104, 20] }],
    [{ kind: 'dipBars' }],
    { style: onBar(90, { width: 0.27 }) },
  ),
  l_sit: planar({ sh: [0, 1.6], t: [0, 0], hand: [0.02, 1.06], leg: [88, 90] }, [{}, { leg: [84, 86] }], [{ kind: 'dipBars' }], { play: 'hold', style: onBar(90, { width: 0.27 }) }),
  hanging_knee_raise: planar(
    { sh: [0, 1.55], t: [0, 0], hand: [0.02, 2.08], leg: [2, -6] },
    [{}, { t: [-24, 0], leg: [106, 20] }],
    [{ kind: 'overheadBar' }],
    { style: onBar(175) },
  ),
  hanging_leg_raise: planar(
    { sh: [0, 1.55], t: [0, 0], hand: [0.02, 2.08], leg: [2, 0], toe: -40 },
    [{}, { t: [-34, -10], leg: [122, 124] }],
    [{ kind: 'overheadBar' }],
    { style: onBar(175) },
  ),
  dragon_flag: planar(
    { sh: [-0.4, 0.58], t: [-92, -90], leg: [92, 92], toe: -40, hand: [-0.72, 0.6], head: 0 },
    [{}, { t: [-142, -134], leg: [142, 142], head: 44 }],
    [{ kind: 'bench', x: -0.86, y: 0.42, w: 1.0 }],
    { seconds: 4, style: { palm: 90, width: 0.14 } },
  ),
  reverse_crunch: planar(
    { sh: [-0.5, 0.12], t: [-90, -90], leg: [172, 88], hand: [0.047, FLAT], pole: [0, 1] },
    [{}, { t: [-126, -96], leg: [218, 128] }],
    [],
    { style: palmsDown },
  ),
  plank: planar(
    { ...straightBody([-1.26, 0.13], 0.345), arm: [0, 90], toe: -58 } as Pose,
    [{}, straightBody([-1.26, 0.13], 0.357)],
    [],
    { play: 'hold', style: { palm: 90, grip: 0.8 } },
  ),
  side_plank: free(
    {
      ...standFree, hip: [0, 0.37, 0], tilt: [74, 74], hand: [0.6, FLAT, 0.24], elbow: [0, -1, -0.8],
      hand2: [0.42, 1.18, 0], elbow2: [1, 0, 0], foot: [-0.82, 0.07, 0], foot2: [-0.82, 0.17, 0.02], knee: [0, 0, 1],
    },
    [{ hip: [0.02, 0.285, 0], tilt: [58, 68] }, {}],
    [],
    { style: { palm: 175, grip: 0.1, hold: 'flat', hold2: 'loose' } },
  ),
  rollout: planar(
    { hip: [-0.3, 0.545], t: [48, 56], foot: [-0.72, 0.045], hand: [0.14, 0.3], toe: POINTED },
    [{}, { hip: [0.02, 0.37], t: [80, 86], hand: [1.0, 0.28] }],
    [each],
    { seconds: 4, style: PALMS_DOWN },
  ),
  russian_twist: free(
    { ...standFree, hip: [0, 0.12, -0.2], lean: [-30, -26], twist: 38, chestHands: 1, hand: [0.05, -0.2, 0.36], elbow: [1, -0.6, -0.4], foot: [0.1, 0.075, 0.5], knee: [0.1, 1, 0] },
    [{}, { twist: -38 }],
    [single],
    { seconds: 2.6, style: { palm: 90, width: 0.055, hold: 'bar' }, withGear: { dumbbells: { style: cupped } } },
  ),
  woodchop: free(
    { ...standFree, hip: [0, 0.9, 0], twist: 34, hand: [0.46, 1.66, 0.3], hand2: [0.34, 1.64, 0.36], elbow: [0.4, -1, 0], elbow2: [0, -1, 0.3], foot: [0.26, 0.075, 0] },
    [{}, { hip: [-0.04, 0.8, 0], lean: [14, 22], twist: -36, hand: [-0.36, 0.76, 0.34], hand2: [-0.46, 0.8, 0.26] }],
    [line([1.05, 2.05, 0.2], 'hands')],
    { style: PALMS_IN },
  ),
  windmill: free(
    { ...standFree, foot: [0.24, 0.075, 0], hand: [0.24, 1.97, 0], elbow: [1, 0, 0], hand2: [-0.28, 0.9, 0.05] },
    [{}, { hip: [0.12, 0.835, -0.06], tilt: [-48, -66], lean: [12, 14], hand: [-0.22, 1.82, 0.02], hand2: [-0.42, 0.42, 0.1] }],
    [near],
    { seconds: 4.4, style: PALMS_DOWN },
  ),
  pallof_press: free(
    { ...standFree, hand: [0.05, 1.22, 0.2], elbow: [1, -0.6, -0.4] },
    [{}, { hand: [0.05, 1.27, 0.52] }],
    [line([1.05, 1.22, 0.24], 'hands')],
    { style: PALMS_IN },
  ),
  cable_crunch: planar(
    { hip: [-0.12, 0.55], t: [8, 14], leg: [6, -88], toe: -72, handRel: [0.14, 0.16] },
    [{}, { hip: [-0.18, 0.54], t: [36, 92], handRel: [0.14, -0.14] }],
    [line([0.74, 2.05], 'hands')],
    { style: { palm: 90, width: 0.1 } },
  ),
  superman: planar(
    { hip: [-0.2, 0.15], t: [90, 89], arm: [92, 92], leg: [-92.5, -92.5], toe: -55 },
    [{}, { t: [84, 68], arm: [102, 102], leg: [-102, -104] }],
    [],
    { style: palmsDown },
  ),

  // ----- Hinge
  good_morning: planar(
    { ...stand, handRel: [0.12, -0.02] },
    [{}, { hip: [-0.26, 0.87], t: [72, 72], handRel: [0.03, -0.12] }],
    [{ kind: 'line', from: 'feet', to: 'neck' }],
    { style: { palm: 90, width: 0.22 } },
  ),
  deadlift: planar(
    { ...stand, hand: [0.1, 0.83], pole: [-1, 0.2] },
    [floorPull, kneePull, {}, {}, kneePull],
    [each],
    { seconds: 4, times: [0, 0.2, 0.42, 0.58, 0.8], style: onBar(175, { width: 0.25 }) },
  ),
  rdl: planar(
    { ...stand, hand: [0.13, 0.88] },
    [{}, { hip: [-0.28, 0.86], t: [72, 72], hand: [0.19, 0.48] }],
    [each, line([0.95, 0.1], 'hands', { bar: 0.3, only: ['cables'] })],
    { style: { palm: 175, width: 0.23 } },
  ),
  single_leg_rdl: planar(
    { ...stand, foot2: [-0.08, 0.104], toe2: -20, hand: [0.15, 0.89] },
    [{}, { hip: [-0.12, 0.88], t: [78, 78], foot2: [-0.95, 0.88], toe2: -88, hand: [0.36, 0.46] }],
    [each, line([1.0, 0.1], 'hands', { only: ['cables'] })],
    { style: { palm: 175, width: 0.2 } },
  ),
  // ----- Cleans, snatches and other whole-body lifts
  power_clean: planar(
    lifter,
    [floorPull, kneePull, tallPull, halfCatch, rack, rack, {}],
    [each],
    { seconds: 5, times: [0, 0.16, 0.25, 0.34, 0.48, 0.62, 0.8], style: barLift },
  ),
  hang_clean: planar(
    lifter,
    [kneePull, tallPull, halfCatch, rack, rack, {}],
    [each],
    { seconds: 4.2, times: [0, 0.14, 0.26, 0.42, 0.6, 0.8], style: barLift },
  ),
  squat_clean: planar(
    lifter,
    [floorPull, kneePull, tallPull, lowCatch, lowCatch, rack, rack, {}],
    [each],
    { seconds: 5.6, times: [0, 0.14, 0.22, 0.33, 0.4, 0.56, 0.66, 0.82], style: barLift },
  ),
  clean_and_jerk: planar(
    { ...lifter, foot2: [0, 0.075], toe2: 0 },
    [
      { ...floorPull }, kneePull, { ...tallPull, foot2: [0, 0.122], toe2: -35 }, halfCatch, rack, dipDown,
      { hip: [-0.02, 0.83], foot: [0.3, 0.075], foot2: [-0.34, 0.116], toe2: -30, hand: [-0.03, 1.93], pole: [0.4, -0.6] },
      overhead, overhead, rack, {},
    ],
    [each],
    { seconds: 7.5, times: [0, 0.1, 0.16, 0.23, 0.32, 0.4, 0.48, 0.58, 0.68, 0.78, 0.89], style: barLift },
  ),
  power_snatch: planar(
    { ...lifter, hand: [0.11, 0.88] },
    [
      { hip: [-0.33, 0.48], t: [62, 62], hand: [0.1, 0.205] },
      { ...kneePull, hip: [-0.27, 0.74], t: [46, 46] },
      { ...tallPull, hand: [0.13, 1.08] },
      { hip: [-0.17, 0.74], t: [14, 10], hand: [-0.05, 1.79], pole: [0.4, -0.6] },
      { hand: [-0.03, 1.985], pole: [0.4, -0.6] },
      { hand: [-0.03, 1.985], pole: [0.4, -0.6] },
      {},
    ],
    [each],
    { seconds: 5, times: [0, 0.16, 0.25, 0.36, 0.5, 0.64, 0.82], style: { ...barLift, width: 0.42 } },
  ),
  push_press: planar({ ...lifter, ...rack }, [{}, dipDown, overhead, overhead], [each], { seconds: 3.4, times: [0, 0.2, 0.42, 0.62], style: barLift }),
  thruster: planar({ ...lifter, ...rack }, [{}, lowCatch, {}, overhead, overhead], [each], { seconds: 4, times: [0, 0.32, 0.5, 0.62, 0.74], style: barLift }),
  front_squat: planar({ ...lifter, ...rack }, [{}, lowCatch], [each], { style: barLift }),
  dumbbell_thruster: planar(
    { ...lifter, ...bellRack },
    [{}, { hip: [-0.22, 0.45], t: [18, 18], hand: [0.13, 0.93] }, {}, bellTop, bellTop],
    [each],
    { seconds: 4, times: [0, 0.32, 0.5, 0.62, 0.74], style: { palm: 90, fixed: true, width: 0.23, flare: 0.3 } },
  ),
  dumbbell_hang_clean: planar(
    { ...lifter, hand: [0.06, 0.85] },
    [{ ...kneePull, hand: [0.1, 0.56] }, { ...tallPull, hand: [0.14, 1.02] }, { hip: [-0.13, 0.78], t: [8, 8], hand: [0.13, 1.3], pole: [0.35, -1] }, bellRack, bellRack, {}],
    [each],
    { seconds: 4.2, times: [0, 0.14, 0.26, 0.42, 0.6, 0.8], style: { palm: 90, fixed: true, width: 0.27, flare: 0.4 } },
  ),
  dumbbell_snatch: planar(
    oneArm,
    [
      { hip: [-0.3, 0.6], t: [58, 58], hand: [0.2, 0.28], arm2: [10, 14] },
      { ...tallPull, hand: [0.24, 1.12] },
      { hip: [-0.12, 0.78], t: [10, 8], hand: [-0.02, 1.86], pole: [0.4, -0.6] },
      bellTop, bellTop, {},
    ],
    [near],
    { seconds: 4.4, times: [0, 0.2, 0.34, 0.48, 0.62, 0.82], style: { palm: 175, fixed: true, width: 0.2, flare: 0.5 } },
  ),
  kb_clean: planar(
    oneArm,
    [bellFloor, bellBack, { hand: [0.24, 1.04], pole: [-0.6, 0.2] }, bellRack, bellRack, { hand: [0.24, 1.04], pole: [-0.6, 0.2] }, bellBack],
    [near],
    { seconds: 4.6, times: [0, 0.17, 0.3, 0.41, 0.6, 0.72, 0.85], style: { palm: 90, fixed: true, width: 0.2 } },
  ),
  kb_clean_press: planar(
    oneArm,
    [bellFloor, bellBack, { hand: [0.24, 1.04], pole: [-0.6, 0.2] }, bellRack, bellRack, bellTop, bellTop, bellRack, bellBack],
    [near],
    { seconds: 6.4, times: [0, 0.12, 0.21, 0.29, 0.38, 0.52, 0.62, 0.76, 0.89], style: { palm: 90, fixed: true, width: 0.2 } },
  ),
  kb_snatch: planar(
    oneArm,
    [bellFloor, bellBack, { hand: [0.34, 1.28], pole: [-0.6, 0.4] }, bellTop, bellTop, { hand: [0.42, 1.3], pole: [-0.6, 0.2] }, bellBack],
    [near],
    { seconds: 4.8, times: [0, 0.17, 0.3, 0.42, 0.6, 0.72, 0.85], style: { palm: 175, fixed: true, width: 0.2 } },
  ),
  kb_deadlift: planar(
    { ...stand, hand: [0.2, 0.84] },
    [{ hip: [-0.32, 0.57], t: [57, 57], hand: [0.16, 0.25] }, bellPastKnees, {}, bellPastKnees],
    [single],
    { times: [0, 0.25, 0.5, 0.75], style: { palm: 175, fixed: true, width: 0.045 } },
  ),
  sumo_deadlift: free(
    { ...standFree, hip: [0, 0.83, 0], foot: [0.4, 0.075, 0], turnout: 36, knee: [1, 0, 0.8], hand: [0.17, 0.74, 0.11], elbow: [0.2, 0, -1] },
    [{ hip: [0, 0.5, -0.24], lean: [52, 52], hand: [0.17, 0.205, 0.1] }, {}],
    [each],
    { style: onBar(175) },
  ),
  kb_swing: planar(
    { ...stand, t: [-3, -3], hand: [0.52, 1.34] },
    [{ hip: [-0.28, 0.78], t: [60, 60], hand: [-0.1, 0.66] }, {}],
    [single],
    { seconds: 1.9, style: together(175, 0.05) },
  ),
  pull_through: planar(
    { ...stand, t: [-2, -2], hand: [0.1, 0.9] },
    [{ hip: [-0.3, 0.83], t: [66, 66], hand: [-0.12, 0.6] }, {}],
    [line([-1.15, 0.2], 'hands')],
    { style: together(90, 0.05) },
  ),
  nordic: planar(
    { ...fromKnees(0), hand: [0.22, 0.98], toe: POINTED } as Pose,
    [{}, { ...fromKnees(62), hand: [0.94, 0.5] }],
    [{ kind: 'anchor', x: -0.34, y: 0.16 }],
    { seconds: 4.4, style: { palm: 175, grip: 0.1 } },
  ),
  band_leg_curl: planar(
    { hip: [0.1, 0.145], t: [90, 88], leg: [-92, -92], arm: [94, 100], toe: -30 },
    [{}, { leg: [-92, -196] }],
    [line([-1.35, 0.1], 'feet')],
    { style: palmsDown },
  ),
  standing_leg_curl: planar(
    { ...stand, t: [10, 10], hand: [0.46, 1.16], leg: [4, -4], foot: undefined, foot2: [0.02, 0.075], toe: 0 },
    [{}, { leg: [0, -98] }],
    [line([1.0, 0.1], 'nearFoot')],
    { style: { palm: 175, width: 0.2 } },
  ),
  cable_kickback: planar(
    { hip: [-0.06, 0.9], t: [24, 26], hand: [0.56, 1.16], leg: [24, -4], foot: undefined, foot2: [0, 0.075], toe: 14 },
    [{}, { leg: [-36, -44] }],
    [line([1.05, 0.1], 'nearFoot')],
    { style: { palm: 175, width: 0.2 } },
  ),
  hip_thrust: planar(
    { sh: [-0.42, 0.54], t: [-90, -90], foot: [0.46, 0.075], hand: [0.02, 0.64] },
    [{ sh: [-0.42, 0.57], t: [-46, -56], hand: [-0.06, 0.4] }, {}],
    [{ kind: 'bench', x: -0.8, y: 0.42, w: 0.4, wide: 0.9 }, { kind: 'load', at: 'hips' }, { kind: 'line', from: [0.02, 0], to: 'hips', only: ['resistance_bands'] }],
    { style: { palm: 175, width: 0.26 }, withGear: { barbells: { pose: { handHip: [0.15, 0.02] }, style: onBar(175, { width: 0.32 }) } } },
  ),
  single_leg_bridge: planar(
    { sh: [-0.5, 0.12], t: [-112, -110], foot: [0.36, 0.075], leg2: [112, 112], hand: [0.047, FLAT], pole: [0, 1], toe: 0, head: 20 },
    [{ t: [-90, -90], leg2: [106, 106], head: 0 }, {}],
    [],
    { style: palmsDown },
  ),

  // ----- Squat and lunge
  step_up: planar(
    { hip: [0.32, 1.34], t: [2, 2], foot: [0.32, 0.495], foot2: [0.3, 0.495], toe2: 0, handRel: [0.03, -0.54] },
    [
      { hip: [-0.04, 0.92], t: [16, 16], foot2: [-0.16, 0.085], toe2: -8 },
      { hip: [0.14, 1.12], t: [12, 12], foot2: [-0.04, 0.58], toe2: -25 },
      {},
      {},
      { hip: [0.14, 1.12], t: [12, 12], foot2: [-0.04, 0.58], toe2: -25 },
    ],
    [{ kind: 'box', x: 0.14, y: 0.42, w: 0.5 }, each],
    { style: SIDES, withGear: { barbells: onBack }, times: [0, 0.2, 0.42, 0.55, 0.78] },
  ),
  bulgarian_split_squat: planar(
    { hip: [0.02, 0.87], t: [6, 6], foot: [0.2, 0.075], foot2: [-0.64, 0.56], toe: 0, toe2: -75, handRel: [0.03, -0.54] },
    [{}, { hip: [-0.12, 0.54], t: [18, 18] }],
    [{ kind: 'bench', x: -1.0, y: 0.42, w: 0.4 }, each],
    { style: SIDES },
  ),
  reverse_lunge: planar(
    { ...stand, foot: [0.05, 0.075], foot2: [-0.03, 0.075], toe: 0, toe2: 0, handRel: [0.03, -0.54] },
    [{}, { hip: [-0.27, 0.53], t: [8, 8], foot2: [-0.72, 0.134], toe2: -55 }],
    [each],
    { style: SIDES, withGear: { barbells: onBack } },
  ),
  back_squat: planar({ ...stand, handChest: [-0.096, 0.1] }, [{}, squatDown], [{ kind: 'load', at: 'neck' }], { style: onBar(175, { width: 0.36, flare: 0.5, bend: { elbow: -1 } }) }),
  overhead_squat: planar(
    { ...stand, handRel: [-0.02, 0.5] },
    [{}, { hip: [-0.2, 0.44], t: [26, 26], handRel: [-0.1, 0.48] }],
    [each],
    { style: { palm: 175, width: 0.42 } },
  ),
  goblet_squat: planar(
    { ...stand, handRel: [0.24, -0.12] },
    [{}, { hip: [-0.22, 0.45], t: [22, 22] }],
    [{ kind: 'load', at: 'single', hang: 'down' }, line([1.05, 0.1], 'hands', { only: ['cables'] })],
    { style: { palm: 90, width: 0.055, flare: 0.7 }, withGear: { dumbbells: { style: cupped } } },
  ),
  band_squat: planar({ ...stand, handRel: [0.12, 0.0] }, [{}, squatDown], [{ kind: 'line', from: 'feet', to: 'hands' }], { style: PALMS_IN }),
  bodyweight_squat: planar(
    { ...stand, handRel: [0.2, -0.48] },
    [{}, { ...squatDown, handRel: [0.53, 0.02] }],
    [],
    { style: palmsDown },
  ),
  pistol_squat: planar(
    { ...stand, foot: [0, 0.075], leg2: [30, 24], toe: 0, handRel: [0.4, -0.26] },
    [{}, { hip: [-0.24, 0.42], t: [40, 44], leg2: [92, 92], handRel: [0.53, 0.02] }],
    [],
    { seconds: 4, style: { palm: 175, grip: 0 } },
  ),
  wall_sit: planar(
    { hip: [-0.44, 0.5], t: [0, 0], foot: [0.04, 0.075], handRel: [0.1, -0.52] },
    [{}, { hip: [-0.44, 0.49] }],
    [{ kind: 'wall', x: -0.56 }],
    { play: 'hold', style: { palm: 175, grip: 0 } },
  ),
  spanish_squat: planar(
    { ...stand, hip: [-0.04, 0.9], handRel: [0.44, -0.18] },
    [{}, { hip: [-0.46, 0.5], t: [6, 6] }],
    [line([0.95, 0.5], 'knees')],
    { style: { palm: 175, grip: 0.2 } },
  ),
  decline_squat: planar(
    { hip: [-0.02, 1.02], t: [2, 2], foot: [-0.02, 0.19], toe: -20, foot2: [0.3, 0.3], toe2: FOLLOW_SHIN, handRel: [0.46, -0.14] },
    [{}, { hip: [-0.2, 0.66], t: [12, 12], foot2: [0.5, 0.36] }],
    [{ kind: 'wedge', x: -0.14 }],
    { seconds: 4, style: { palm: 175, grip: 0 } },
  ),
  sumo_squat: free(
    { ...standFree, hip: [0, 0.8, 0], foot: [0.42, 0.075, 0], turnout: 38, knee: [1, 0, 0.8], lean: [6, 6], hand: [0.05, 0.8, 0.17] },
    [{}, { hip: [0, 0.5, -0.12], lean: [20, 20], hand: [0.05, 0.42, 0.1] }],
    [single],
    { style: { palm: 175, width: 0.05, hold: 'bar' }, withGear: { dumbbells: { style: cupped }, barbells: { style: { width: 0.16 } } } },
  ),
  copenhagen: free(
    {
      ...standFree, hip: [0, 0.48, 0], tilt: [82, 84], hand: [0.62, FLAT, 0.22], elbow: [0, -1, -0.8],
      hand2: [0.06, 0.56, 0.08], elbow2: [0, 0.4, 1], foot: [-0.82, 0.36, 0], foot2: [-0.82, 0.565, 0], knee: [0, 0, 1],
    },
    [{ hip: [0.02, 0.325, 0], tilt: [62, 72], foot: [-0.8, 0.09, 0.02], hand2: [0.1, 0.42, 0.1] }, {}],
    [{ kind: 'bench', x: -0.3, y: 0.42, w: 0.6, wide: -0.95 }],
    { style: { palm: 175, grip: 0.1, hold: 'flat', hold2: 'loose' } },
  ),
  band_adduction: free(
    { ...standFree, hip: [-0.05, 0.918, 0], foot2: [-0.13, 0.075, 0], foot: [0.44, 0.17, 0.02], hand: [0.3, 0.92, 0.06], hand2: [-0.3, 1.02, 0.14] },
    [{}, { foot: [-0.08, 0.12, 0.16] }],
    [line([1.0, 0.1, 0.05], 'nearFoot')],
    { style: PALMS_IN },
  ),
  hip_abduction: free(
    { ...standFree, hip: [-0.05, 0.918, 0], foot2: [-0.13, 0.075, 0], foot: [0.04, 0.12, 0.14], hand: [0.3, 0.92, 0.06], hand2: [-0.3, 1.02, 0.14] },
    [{}, { foot: [0.52, 0.26, 0] }],
    [line([-1.0, 0.1, 0.12], 'nearFoot')],
    { style: PALMS_IN },
  ),
  lateral_lunge: free(
    { ...standFree, hip: [0, 0.8, 0], foot: [0.44, 0.075, 0], chestHands: 1, hand: [0.05, -0.16, 0.26], elbow: [1, -0.8, -0.2] },
    [{}, { hip: [0.28, 0.5, -0.16], lean: [28, 30], tilt: [4, 0] }],
    [{ kind: 'load', at: 'single', hang: 'down' }],
    { style: { palm: 90, width: 0.055, hold: 'bar' }, withGear: { dumbbells: { style: cupped } } },
  ),

  // ----- Hip flexors
  leg_raise: planar(
    { hip: [0, 0.12], t: [-90, -90], leg: [92, 92], hand: [0.03, FLAT], pole: [0, 1] },
    [{}, { leg: [172, 170] }],
    [],
    { style: palmsDown },
  ),
  knee_drive: planar(
    { hip: [0, 0.92], t: [0, 0], leg: [0, 0], foot2: [0, 0.075], arm: [4, 10], toe: 0 },
    [{}, { leg: [104, 6] }],
    [{ kind: 'load', at: 'toes' }, line([-0.75, 0.08], 'nearFoot', { only: ['resistance_bands', 'cables'] })],
    { style: { palm: 90, grip: 0.5 } },
  ),
  mountain_climber: planar(
    { ...pushUp, foot2: [-0.74, 0.39], toe2: -50 } as Pose,
    [{}, { foot: [-0.74, 0.39], foot2: [-1.26, 0.13] }],
    [],
    { seconds: 1.4, style: flatHands },
  ),

  // ----- Calves and shins
  heel_drop: planar(
    { hip: [0, 1.14], t: [0, 0], foot: [0, 0.3], leg2: [8, -60], toe: -28, handRel: [0.42, -0.2] },
    [{}, { hip: [0, 1.055], foot: [-0.01, 0.218], toe: 16 }],
    [{ kind: 'box', x: 0.1, y: 0.18, w: 0.4 }],
    { seconds: 4.4, style: { palm: 175, grip: 0.4 } },
  ),
  calf_raise: planar(
    { hip: [0, 1.055], t: [0, 0], foot: [0, 0.218], toe: 16, handRel: [0.15, -0.52] },
    [{}, { hip: [0, 1.14], foot: [0.01, 0.296], toe: -28 }],
    [{ kind: 'box', x: 0.1, y: 0.18, w: 0.4 }, each, line([0.95, 0.1], 'hands', { bar: 0.26, only: ['cables'] })],
    { seconds: 4, style: { palm: 175, width: 0.22 } },
  ),
  seated_calf_raise: planar(
    { hip: [-0.4, 0.52], t: [2, 2], foot: [0.05, 0.075], toe: 0, handRel: [0.36, -0.32] },
    [{}, { foot: [0.07, 0.122], toe: -34 }],
    [{ kind: 'bench', x: -0.66, y: 0.42, w: 0.42 }, { kind: 'load', at: 'thighs' }],
    { style: { palm: 175, width: 0.12 }, withGear: { dumbbells: { style: { width: 0.2 } } } },
  ),
  band_calf_press: planar(
    { hip: [-0.2, 0.12], t: [-6, -6], leg: [92, 91], toe: 12, hand: [0.2, 0.44] },
    [{}, { toe: -48 }],
    [{ kind: 'line', from: 'feet', to: 'hands' }],
    { style: { palm: 90, width: 0.1 } },
  ),
  pogo_hop: planar(
    { hip: [0, 0.88], t: [2, 2], foot: [0, 0.09], toe: -8, leg2: [26, -70], arm: [-8, 62] },
    [{}, { hip: [0, 1.06], foot: [0.01, 0.24], toe: -45, arm: [10, 80] }],
    [],
    { seconds: 0.9, style: { palm: 90, grip: 0.7 } },
  ),
  tib_raise: planar(
    { hip: [-0.2, 0.87], t: [-6, -2], foot: [0.06, 0.075], toe: 0 },
    [{}, { toe: 34 }],
    [{ kind: 'wall', x: -0.38 }],
    { style: planted() },
  ),
  band_dorsiflexion: planar(
    { hip: [-0.2, 0.12], t: [-32, -28], leg: [91, 91], toe: -44, hand: [-0.56, FLAT] },
    [{}, { toe: 14 }],
    [line([1.3, 0.14], 'nearFoot')],
    { style: { ...palmsDown, fingers: [0.4, -1], width: 0.26 } },
  ),
  weighted_toe_raise: planar(
    { hip: [-0.3, 0.84], t: [0, 0], leg: [90, 4], toe: -40, hand: [-0.34, 0.73 + FLAT] },
    [{}, { toe: 12 }],
    [{ kind: 'box', x: -0.62, y: 0.73, w: 0.62 }, { kind: 'load', at: 'toes' }],
    { style: { ...palmsDown, width: 0.27 } },
  ),
  heel_walk: planar(
    { hip: [0, 0.91], t: [0, 0], foot: [0.13, 0.075], foot2: [-0.13, 0.075], toe: 32 },
    [{}, { foot: [0, 0.075], foot2: [0, 0.15] }, { foot: [-0.13, 0.075], foot2: [0.13, 0.075] }, { foot: [0, 0.15], foot2: [0, 0.075] }],
    [],
    { play: 'cycle', seconds: 1.6, style: { palm: 90, grip: 0.5 } },
  ),
}
