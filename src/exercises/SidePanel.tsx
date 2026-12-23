import { useEffect, useLayoutEffect, useRef } from 'react'
import { exerciseById, muscleById } from '../data'
import { loadStage } from '../demos/stage'
import { useStore } from '../state/store'
import { Credits } from './Credits'
import { ExerciseView } from './ExerciseView'
import { MuscleDetail } from './MuscleDetail'
import { MuscleList } from './MuscleList'
import { SearchBox } from './SearchBox'
import { SearchResults } from './SearchResults'

export function SidePanel() {
  const { selectedId, exerciseId, query, gearFilter, modelReady } = useStore()
  const exercise = exerciseId ? exerciseById.get(exerciseId) : undefined
  const muscle = selectedId ? muscleById.get(selectedId) : undefined
  const scroller = useRef<HTMLElement>(null)
  const listKey = `list ${gearFilter} ${query}`
  const view = exerciseId ?? selectedId ?? listKey
  const listScroll = useRef<Record<string, number>>({})

  // A new view starts at the top, and going back to a list returns to the same place in it.
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = listScroll.current[view] ?? 0
  }, [view])

  // Fetch the demo body once the main one is up, so the first demo appears at once.
  useEffect(() => {
    if (modelReady) loadStage().catch(() => {})
  }, [modelReady])

  return (
    <aside
      ref={scroller}
      aria-label="Exercises"
      className="min-h-0 overflow-y-auto border-line bg-ground p-5 max-lg:flex-1 max-lg:border-t lg:w-[30%] lg:max-w-[480px] lg:min-w-[380px] lg:border-l lg:p-6"
      onScroll={(e) => { if (view === listKey) listScroll.current[listKey] = e.currentTarget.scrollTop }}
    >
      <SearchBox />
      <div className="mt-5">
        {exercise ? (
          <ExerciseView key={exercise.id} exercise={exercise} />
        ) : muscle ? (
          <MuscleDetail key={muscle.id} muscle={muscle} />
        ) : query.trim() || gearFilter ? (
          <SearchResults />
        ) : (
          <MuscleList />
        )}
      </div>
      <Credits />
    </aside>
  )
}
