import type { Level } from './plan'

/** Cool to hot, one clear step for each level. Shared by the body, the legend and the bars. */
export const LEVEL_COLORS: Record<Level, string> = {
  None: '#5b5e63',
  Minimal: '#3f74ff',
  Light: '#27cf94',
  Moderate: '#ffdf2b',
  High: '#ff8b17',
  Most: '#ff2a1a',
}
