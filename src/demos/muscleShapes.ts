import type { JointName, View } from './rig'

export interface MuscleShape {
  muscle: string
  layer: 'torso' | 'arm' | 'leg'
  from: JointName
  to: JointName
  /** Centre along the bone from 0 to 1. */
  at: number
  /** Distance from the bone toward the front of the body, or away from the midline in flat views. */
  off: number
  len: number
  w: number
  /** Full length of the bone, used to shrink the shape when the limb is foreshortened. */
  ref: number
  tilt?: number
  /** Torso bones run upward, so "front" is on the other side of them. */
  torso?: boolean
  /** Drawn on both sides of the body in flat views. */
  mirror?: boolean
  tendon?: boolean
}

type Rest = Partial<Pick<MuscleShape, 'tilt' | 'mirror' | 'tendon'>>

const lower = (muscle: string, at: number, off: number, len: number, w: number, r: Rest = {}): MuscleShape => ({ muscle, layer: 'torso', from: 'pelvis', to: 'waist', at, off, len, w, ref: 0.22, torso: true, ...r })
const upper = (muscle: string, at: number, off: number, len: number, w: number, r: Rest = {}): MuscleShape => ({ muscle, layer: 'torso', from: 'waist', to: 'neck', at, off, len, w, ref: 0.28, torso: true, ...r })
const arm = (muscle: string, at: number, off: number, len: number, w: number, r: Rest = {}): MuscleShape => ({ muscle, layer: 'arm', from: 'sh', to: 'el', at, off, len, w, ref: 0.29, ...r })
const fore = (muscle: string, at: number, off: number, len: number, w: number, r: Rest = {}): MuscleShape => ({ muscle, layer: 'arm', from: 'el', to: 'wr', at, off, len, w, ref: 0.26, ...r })
const thigh = (muscle: string, at: number, off: number, len: number, w: number, r: Rest = {}): MuscleShape => ({ muscle, layer: 'leg', from: 'hp', to: 'kn', at, off, len, w, ref: 0.42, ...r })
const shank = (muscle: string, at: number, off: number, len: number, w: number, r: Rest = {}): MuscleShape => ({ muscle, layer: 'leg', from: 'kn', to: 'an', at, off, len, w, ref: 0.42, ...r })

const T: Rest = { tendon: true }
const M: Rest = { mirror: true }

const side: MuscleShape[] = [
  lower('erector_spinae', 0.95, -0.07, 0.34, 0.055),
  lower('rectus_abdominis', 0.95, 0.072, 0.34, 0.052),
  lower('obliques', 0.8, 0.012, 0.24, 0.075),
  lower('glutes', -0.12, -0.062, 0.19, 0.125),
  upper('latissimus_dorsi', 0.3, -0.052, 0.27, 0.085),
  upper('rhomboids', 0.68, -0.088, 0.14, 0.05),
  upper('trapezius', 0.86, -0.075, 0.24, 0.055, { tilt: 8 }),
  upper('pectoralis_major', 0.6, 0.07, 0.17, 0.09, { tilt: 10 }),
  arm('rotator_cuff', 0.02, -0.025, 0.1, 0.075),
  arm('posterior_deltoid', 0.14, -0.032, 0.15, 0.05),
  arm('anterior_deltoid', 0.14, 0.032, 0.15, 0.05),
  arm('lateral_deltoid', 0.17, 0, 0.17, 0.056),
  arm('biceps_brachii', 0.6, 0.024, 0.17, 0.05),
  arm('triceps_brachii', 0.56, -0.024, 0.21, 0.052),
  arm('biceps_tendon', 0.96, 0.026, 0.07, 0.022, T),
  arm('rotator_cuff_tendons', 0.03, 0, 0.06, 0.05, T),
  fore('forearms', 0.4, 0, 0.2, 0.062),
  thigh('hip_flexors', 0.06, 0.055, 0.2, 0.062),
  thigh('adductors', 0.32, 0, 0.24, 0.06),
  thigh('quadriceps', 0.52, 0.036, 0.35, 0.08),
  thigh('hamstrings', 0.54, -0.036, 0.33, 0.07),
  thigh('quadriceps_tendon', 0.93, 0.045, 0.075, 0.026, T),
  shank('patellar_tendon', 0.09, 0.044, 0.085, 0.026, T),
  shank('calves', 0.32, -0.028, 0.23, 0.07),
  shank('achilles_tendon', 0.82, -0.028, 0.16, 0.024, T),
  shank('tibialis_anterior', 0.42, 0.026, 0.27, 0.038),
]

const limbsFlat = (view: 'front' | 'back'): MuscleShape[] => {
  const f = view === 'front'
  return [
    arm('lateral_deltoid', 0.14, 0.024, 0.17, 0.06, M),
    ...(f
      ? [
          arm('anterior_deltoid', 0.12, -0.018, 0.15, 0.056, M),
          arm('biceps_brachii', 0.6, 0, 0.17, 0.06, M),
          arm('triceps_brachii', 0.58, 0.032, 0.18, 0.026, M),
          arm('biceps_tendon', 0.97, 0, 0.07, 0.024, { ...M, ...T }),
        ]
      : [
          arm('posterior_deltoid', 0.12, -0.016, 0.15, 0.06, M),
          arm('triceps_brachii', 0.56, 0, 0.21, 0.066, M),
          arm('biceps_brachii', 0.62, -0.032, 0.15, 0.026, M),
        ]),
    arm('rotator_cuff_tendons', 0.02, 0, 0.06, 0.05, { ...M, ...T }),
    fore('forearms', 0.4, 0, 0.2, 0.062, M),
    ...(f
      ? [
          thigh('hip_flexors', 0.05, 0.01, 0.17, 0.07, M),
          thigh('adductors', 0.34, -0.046, 0.26, 0.05, M),
          thigh('quadriceps', 0.55, 0.012, 0.34, 0.1, M),
          thigh('quadriceps_tendon', 0.93, 0, 0.075, 0.03, { ...M, ...T }),
          shank('patellar_tendon', 0.09, 0, 0.085, 0.028, { ...M, ...T }),
          shank('tibialis_anterior', 0.42, 0.012, 0.27, 0.044, M),
        ]
      : [
          thigh('hamstrings', 0.55, 0, 0.33, 0.1, M),
          shank('calves', 0.32, 0, 0.22, 0.09, M),
          shank('achilles_tendon', 0.84, 0, 0.14, 0.024, { ...M, ...T }),
        ]),
  ]
}

const front: MuscleShape[] = [
  ...limbsFlat('front'),
  lower('rectus_abdominis', 0.85, 0.032, 0.3, 0.056, M),
  lower('obliques', 0.85, 0.095, 0.25, 0.052, { ...M, tilt: 6 }),
  lower('glutes', -0.02, 0.135, 0.13, 0.045, M),
  upper('pectoralis_major', 0.62, 0.078, 0.13, 0.145, M),
  upper('trapezius', 1.02, 0.085, 0.05, 0.12, { ...M, tilt: 20 }),
  upper('latissimus_dorsi', 0.3, 0.145, 0.19, 0.036, { ...M, tilt: -8 }),
  upper('rotator_cuff', 0.86, 0.15, 0.08, 0.08, M),
]

const back: MuscleShape[] = [
  ...limbsFlat('back'),
  lower('erector_spinae', 0.9, 0.032, 0.32, 0.05, M),
  lower('obliques', 0.8, 0.108, 0.2, 0.04, M),
  lower('glutes', -0.06, 0.068, 0.17, 0.125, M),
  upper('latissimus_dorsi', 0.22, 0.082, 0.27, 0.1, { ...M, tilt: -14 }),
  upper('rhomboids', 0.68, 0.042, 0.13, 0.062, { ...M, tilt: 24 }),
  upper('rotator_cuff', 0.72, 0.118, 0.09, 0.09, M),
  upper('trapezius', 0.76, 0.034, 0.28, 0.062, { ...M, tilt: -10 }),
  upper('trapezius', 0.98, 0.085, 0.055, 0.13, { ...M, tilt: 16 }),
]

export const MUSCLE_SHAPES: Record<View, MuscleShape[]> = { side, front, back }
