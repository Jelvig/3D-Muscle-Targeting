import { useStore, type CameraView, type Layer } from '../state/store'

const views: [CameraView, string][] = [
  ['full', 'Full body'],
  ['upper', 'Upper body'],
  ['lower', 'Lower body'],
  ['arms', 'Arms'],
  ['back', 'Back'],
]
const layers: [Layer, string][] = [
  ['surface', 'Surface'],
  ['deep', 'Deep'],
]

const group = 'flex shrink-0 rounded-lg bg-surface/90 p-1 backdrop-blur'
const button = 'min-h-9 rounded-md px-3 text-sm font-medium transition-colors max-sm:px-2.5'

export function ViewControls() {
  const { layer, showTendons, camera, look, setLayer, toggleTendons } = useStore()
  // In the workout tab tendons take the load colours.
  const dot = useStore((s) => s.tab === 'workout') ? 'border-ink' : 'border-tendon'
  const dotOn = dot === 'border-ink' ? 'bg-ink' : 'bg-tendon'
  return (
    <div className="pointer-events-auto flex max-w-full gap-2 scroll-row max-lg:rounded-lg">
      <div className={group} role="group" aria-label="Part of the body to look at">
        {views.map(([id, label]) => (
          <button key={id} aria-pressed={camera.view === id} className={`${button} whitespace-nowrap ${camera.view === id ? 'bg-ink text-ground' : 'text-muted hover:bg-raised hover:text-ink'}`} onClick={() => look(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className={group} role="group" aria-label="Layers">
        {layers.map(([id, label]) => (
          <button
            key={id}
            aria-pressed={layer === id}
            className={`${button} ${layer === id ? 'bg-ink text-ground' : 'text-muted hover:text-ink'}`}
            onClick={() => setLayer(id)}
          >
            {label}
          </button>
        ))}
        <button
          aria-pressed={showTendons}
          className={`${button} ml-1 flex items-center gap-2 ${showTendons ? 'text-ink' : 'text-muted'}`}
          onClick={toggleTendons}
        >
          <span className={`size-3 rounded-full border-2 ${dot} ${showTendons ? dotOn : ''}`} />
          Tendons
        </button>
      </div>
    </div>
  )
}
