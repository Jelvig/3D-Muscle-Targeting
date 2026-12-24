/** Shared by the 3D scenes and the interface, so a colour always means the same thing. */
export const COLORS = {
  ground: '#15171a',
  /** Muscles an exercise mainly trains. */
  primary: '#ff4b2b',
  /** Muscles that help. */
  secondary: '#ffb03a',
  tendon: '#5fe0d0',
  /** The tendon that is picked. Kept well away from the amber of helping muscles. */
  tendonPicked: '#ffee32',
} as const
