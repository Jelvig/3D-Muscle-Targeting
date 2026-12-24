/** Lists every demo where the body goes through the floor or its gear. `npm run check:contact [demo ...]` */
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' })
const { loadPoints, contactsOf } = await server.ssrLoadModule('/src/demos/contact.ts')
const { exercises } = await server.ssrLoadModule('/src/data/index.ts')
const { motions } = await server.ssrLoadModule('/src/demos/motions.ts')
const only = process.argv.slice(2)
const points = await loadPoints()
const cm = (m) => (m * 100).toFixed(1)
const seen = new Set()
const used = new Set(exercises.map((e) => e.demo))
for (const e of [...exercises, ...Object.keys(motions).filter((m) => !used.has(m)).map((demo) => ({ demo, equipment: [[demo.startsWith('kb') ? 'kettlebells' : demo.startsWith('dumb') ? 'dumbbells' : 'barbells']] }))]) {
  for (const gear of e.equipment) {
    const key = `${e.demo} ${gear}`
    if (seen.has(key) || (only.length && !only.includes(e.demo))) continue
    seen.add(key)
    for (const c of contactsOf(e.demo, gear, points)) {
      const low = Object.entries(c.low).filter(([part, y]) => y < -0.012 || (/hand|foot/.test(part) && y < 0.07 && (only.length || y > 0.012)))
      const inside = c.inside.filter((i) => i.depth > 0.012)
      if (low.length || inside.length || only.length)
        console.log(key.padEnd(40), c.phase, low.map(([p, y]) => `${p} ${cm(y)}`).join(', '), '|', inside.map((i) => `${i.part} in ${i.gear} ${cm(i.depth)}`).join(', '))
    }
  }
}
await server.close()
