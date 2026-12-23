import { sources, type Target } from '../data'

/** What a study measured, with a link to it. */
export function Finding({ evidence }: { evidence: NonNullable<Target['evidence']> }) {
  const source = sources[evidence.source]
  if (!source) return null
  return (
    <>
      {evidence.finding}.{' '}
      <a className="text-ink underline decoration-line underline-offset-2 hover:decoration-ink" href={source.url} target="_blank" rel="noreferrer" title={source.title}>
        {source.label}
      </a>
    </>
  )
}
