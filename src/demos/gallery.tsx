// Development page that shows every demo at both ends of its movement. Open /demo-gallery.html
// with `npm run dev`. Add ?from=24 to start at the 25th exercise, or ?only=curl,dip for some demos.
// ?at=0,0.2,0.4 picks the moments to show, with ?columns=2&height=300 for a closer look.
import { createRoot } from 'react-dom/client'
import '../index.css'
import { exercises } from '../data'
import { DemoView } from './DemoView'
import { motions } from './motions'
import { highlightsFor } from './highlights'

const query = new URLSearchParams(location.search)
const only = query.get('only')?.split(',')
const start = Number(query.get('from') ?? 0)
const back = query.has('back')
const list = only ? exercises.filter((e) => only.includes(e.demo) || only.includes(e.id)) : exercises.slice(start, start + 24)
// Motions no exercise uses yet can be shown by name.
for (const demo of only ?? []) if (motions[demo] && !list.some((e) => e.demo === demo || e.id === demo)) list.push({ ...exercises[0]!, id: demo, demo, equipment: [[demo.startsWith('kb') ? 'kettlebells' : demo.startsWith('dumbbell') ? 'dumbbells' : 'barbells']] })
const phases = query.get('at')?.split(',').map(Number) ?? [0, 0.5]
const columns = Number(query.get('columns') ?? 4)
const height = Number(query.get('height') ?? 215)

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 4, padding: 4, font: '12px sans-serif' }}>
    {list.map((e) => (
      <div key={e.id} style={{ background: '#1f2226' }}>
        {e.id}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${phases.length}, 1fr)`, height }}>
          {phases.map((s) => (
            <DemoView key={s} demo={e.demo} gear={e.equipment[0]!} highlights={highlightsFor(e)} from={back ? 'back' : 'front'} playing={false} still={s} label={e.name} />
          ))}
        </div>
      </div>
    ))}
  </div>,
)
