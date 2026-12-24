import { unlockBytes } from './vault.mjs'

// Keep the nine small tree images intact. Only the stage and viewer need large images.
export function detailLoader(
  file: string,
  secret: Uint8Array,
  onReady: (i: number, url: string) => void
) {
  const tag = /^memories-([0-9a-f]{16})\.bin$/.exec(file)?.[1]
  if (!tag) throw Error('Invalid gift file')
  const loaded = new Map<number, string>()
  const pending = new Map<number, AbortController>()

  async function request(i: number, ahead = false) {
    if (i < 0 || i >= 9 || loaded.has(i) || pending.has(i)) return
    if (pending.size >= 2) {
      if (ahead) return
      // When swiping quickly, give the newest selection priority.
      const oldest = pending.keys().next().value!
      pending.get(oldest)!.abort()
      pending.delete(oldest)
    }
    const controller = new AbortController()
    pending.set(i, controller)
    const timer = setTimeout(() => controller.abort(), 15000)
    let url: string | undefined
    try {
      const name = `photo-${tag}-${i + 1}.bin`
      const response = await fetch('./' + name, { cache: 'no-store', signal: controller.signal })
      if (!response.ok) return
      const data = await unlockBytes(new Uint8Array(await response.arrayBuffer()), secret, name)
      url = URL.createObjectURL(new Blob([data], { type: 'image/webp' }))
      const img = new Image()
      img.src = url
      await img.decode()
      if (controller.signal.aborted) return
      loaded.set(i, url)
      onReady(i, url)
    } catch {
      // A missing or invalid detail never interrupts the show. Reopening retries it.
    } finally {
      clearTimeout(timer)
      if (url && loaded.get(i) !== url) URL.revokeObjectURL(url)
      if (pending.get(i) === controller) pending.delete(i)
    }
  }

  return { request, get: (i: number) => loaded.get(i) }
}
