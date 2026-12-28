import { useStore } from '../state/store'

export function SearchBox() {
  const query = useStore((s) => s.query)
  const setQuery = useStore((s) => s.setQuery)
  return (
    <form role="search" className="relative" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur() }}>
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="8.5" cy="8.5" r="5.5" />
        <path d="m13 13 4 4" />
      </svg>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search exercises"
        placeholder="Search, like kettlebell swing"
        autoComplete="off"
        enterKeyHint="search"
        className="min-h-12 w-full rounded-xl bg-surface pr-12 pl-10.5 text-base text-ink placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button type="button" aria-label="Clear the search" className="absolute top-1 right-1 grid size-10 place-items-center rounded-lg text-muted hover:text-ink" onClick={() => setQuery('')}>
          <svg viewBox="0 0 12 12" className="size-3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="m2 2 8 8M10 2l-8 8" />
          </svg>
        </button>
      )}
    </form>
  )
}
