const link = 'underline decoration-line underline-offset-2 hover:text-ink'

export function Credits() {
  return (
    <footer className="mt-8 border-t border-line pt-4 text-sm leading-normal text-muted">
      <p>General fitness information, not medical advice.</p>
      <p className="mt-2">
        3D body: BodyParts3D, © The Database Center for Life Science licensed under{' '}
        <a className={link} href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC Attribution 4.0 International</a>.
        Simplified and regrouped for this app.{' '}
        <a className={link} href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">Source</a>
      </p>
    </footer>
  )
}
