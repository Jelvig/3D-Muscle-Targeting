/** Set by claude.ai when it hosts the app. Its pages save files through this, since plain downloads are blocked there. */
interface HostWindow {
  claude?: { use(name: 'downloads'): Promise<{ save(file: { filename: string; data: Blob }): Promise<unknown> } | null> }
}

export type Saved = 'saved' | 'cancelled' | 'failed'

const nameOf = (error: unknown) => (error instanceof Error ? error.name : '')

/** Hands a file to the person: the share sheet on a phone, a download elsewhere. */
export async function saveFile(blob: Blob, filename: string): Promise<Saved> {
  const { claude } = window as HostWindow
  if (claude) {
    try {
      const downloads = await claude.use('downloads')
      if (!downloads) return 'failed'
      await downloads.save({ filename, data: blob })
      return 'saved'
    } catch (error) {
      return (error as { code?: string }).code === 'declined' ? 'cancelled' : 'failed'
    }
  }

  const file = new File([blob], filename, { type: blob.type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'saved'
    } catch (error) {
      if (nameOf(error) === 'AbortError') return 'cancelled'
      // Sharing can be refused, for example when making the file took too long. Download it instead.
    }
  }
  const url = URL.createObjectURL(file)
  const link = Object.assign(document.createElement('a'), { href: url, download: filename })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'saved'
}
