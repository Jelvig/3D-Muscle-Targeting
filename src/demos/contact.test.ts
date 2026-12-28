import { describe, expect, it } from 'vitest'
import { exercises } from '../data'
import { contactsOf, loadPoints } from './contact'
import { bodyAt } from './pose'
import { motions } from './motions'

const points = await loadPoints()
const demos = [...new Map(exercises.flatMap((e) => e.equipment.map((gear) => [`${e.demo} ${gear}`, { demo: e.demo, gear }] as const)))]

describe('demo contact', () => {
  it.each(demos)('%s stays out of the floor and off its bars', (_, { demo, gear }) => {
    for (const c of contactsOf(demo, gear, points)) {
      for (const [part, y] of Object.entries(c.low)) expect(y, `${part} at ${c.phase}`).toBeGreaterThan(-0.03)
      // Hands wrap handles with a little squash, and nothing else may cross a bar.
      for (const i of c.inside) if (i.gear === 'bar') expect(i.depth, `${i.part} at ${c.phase}`).toBeLessThan(0.0145)
    }
  })

  it.each(['push_up', 'decline_push_up', 'diamond_push_up', 'pike_push_up', 'handstand_push_up', 'mountain_climber'])('%s keeps its hands on the floor', (demo) => {
    for (const c of contactsOf(demo, ['bodyweight'], points)) {
      for (const part of ['handL', 'handR']) expect(Math.abs(c.low[part]!), `${part} at ${c.phase}`).toBeLessThan(0.012)
    }
  })

  it.each(['pull_up', 'chin_up', 'dip', 'hanging_leg_raise'])('%s keeps its hands on a bar that does not move', (demo) => {
    const at = [0, 0.2, 0.5].map((phase) => bodyAt(motions[demo]!, phase, ['pull_up_bar']).left.grip)
    for (const grip of at) expect(grip.distanceTo(at[0]!)).toBeLessThan(0.01)
  })
})
