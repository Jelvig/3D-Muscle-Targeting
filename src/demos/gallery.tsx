// Development page that shows every demo at three moments. Open /demo-gallery.html with `npm run dev`.
import { createRoot } from 'react-dom/client'
import '../index.css'
import { exercises } from '../data'
import { DemoFigure } from './DemoFigure'
import { highlightsFor } from './highlights'

const only = new URLSearchParams(location.search).get('from')
const start = Number(only ?? 0)
const list = exercises.slice(start, only === null ? undefined : start + 24)

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, padding: 6, background: '#15171a', color: '#ddd', font: '12px sans-serif' }}>
    {list.map((e) => (
      <div key={e.id} style={{ background: '#1f2226' }}>
        {e.id}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
          {[0, 0.5].map((s) => (
            <DemoFigure key={s} demo={e.demo} gear={e.equipment[0]![0]!} highlights={highlightsFor(e)} playing={false} still={s} label={e.name} className="gallery-fig" />
          ))}
        </div>
      </div>
    ))}
  </div>,
)
