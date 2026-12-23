// Development page that shows every demo at both ends of its movement. Open /demo-gallery.html
// with `npm run dev`. Add ?from=24 to start at the 25th exercise, or ?only=curl,dip for some demos.
import { createRoot } from 'react-dom/client'
import '../index.css'
import { exercises } from '../data'
import { DemoView } from './DemoView'
import { highlightsFor } from './highlights'

const query = new URLSearchParams(location.search)
const only = query.get('only')?.split(',')
const start = Number(query.get('from') ?? 0)
const back = query.has('back')
const list = only ? exercises.filter((e) => only.includes(e.demo) || only.includes(e.id)) : exercises.slice(start, start + 24)

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, padding: 4, font: '12px sans-serif' }}>
    {list.map((e) => (
      <div key={e.id} style={{ background: '#1f2226' }}>
        {e.id}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', height: 215 }}>
          {[0, 0.5].map((s) => (
            <DemoView key={s} demo={e.demo} gear={e.equipment[0]!} highlights={highlightsFor(e)} from={back ? 'back' : 'front'} playing={false} still={s} label={e.name} />
          ))}
        </div>
      </div>
    ))}
  </div>,
)
