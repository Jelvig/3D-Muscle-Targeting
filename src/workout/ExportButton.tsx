import { useState } from 'react'
import { saveFile } from '../lib/saveFile'
import type { Day } from './plan'
import { useWorkout } from './store'

/** Saves days as a PDF made for a phone screen. */
export function ExportButton({ days, label }: { days: Day[]; label: string }) {
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle')
  const run = async () => {
    setState('working')
    try {
      // The PDF code is large, so it loads when someone first exports.
      const { planPdf, pdfName } = await import('./pdf')
      setState((await saveFile(await planPdf(days, useWorkout.getState().goal), pdfName(days))) === 'failed' ? 'failed' : 'idle')
    } catch (error) {
      console.error(error)
      setState('failed')
    }
  }
  return (
    <>
      <button className="min-h-10 rounded-lg bg-ink px-3.5 text-sm font-semibold text-ground hover:bg-ink/90 disabled:opacity-60" disabled={state === 'working'} onClick={run}>
        {state === 'working' ? 'Making the PDF' : label}
      </button>
      {state === 'failed' && <p role="alert" className="basis-full py-1 text-sm">The PDF could not be saved here. Try again, or open the app in another browser.</p>}
    </>
  )
}
