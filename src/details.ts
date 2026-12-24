import { unlockBytes } from './vault.mjs'
import { downloadBytes } from './transfer.mjs'

// Keep one active transfer per slot. The viewer can promote a queued frame
// to its original 1600px version, without blocking the rest of the album.
export function detailLoader(
  file: string,
  secret: Uint8Array,
  onChange: (i: number) => void,
  frames = false
) {
  const tag = /^memories-([0-9a-f]{16})\.bin$/.exec(file)?.[1]
  if (!tag) throw Error('Invalid gift file')
  const loaded = new Map<number, string>()
  const full = new Set<number>()
  const pending = new Map<number, boolean>()
  const failed = new Set<number>()
  const queue: { i: number; zoom: boolean }[] = []

  async function download(i: number, zoom: boolean) {
    const name = `${zoom ? 'photo' : 'frame'}-${tag}-${i + 1}.bin`
    const bytes = await downloadBytes(name)
    const data = await unlockBytes(bytes, secret, name)
    const url = URL.createObjectURL(new Blob([data], { type: 'image/webp' }))
    const img = new Image()
    try {
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = reject
        img.src = url
      })
      // Some WebViews reject decode() even after a successful load.
      if (!img.naturalWidth) throw Error('Invalid photo')
      const previous = loaded.get(i)
      loaded.set(i, url)
      if (zoom) full.add(i)
      if (previous) URL.revokeObjectURL(previous)
    } catch (error) {
      URL.revokeObjectURL(url)
      throw error
    }
  }

  async function load(i: number, zoom: boolean) {
    pending.set(i, zoom)
    failed.delete(i)
    try {
      await download(i, zoom)
    } catch {
      // Use the independent encrypted rendition if a file is unreachable.
      // Never promote a tiny ornament to the stage or the viewer.
      if (!loaded.has(i) && frames) {
        pending.set(i, !zoom)
        try {
          await download(i, !zoom)
        } catch {
          failed.add(i)
        }
      } else if (!loaded.has(i)) failed.add(i)
    } finally {
      pending.delete(i)
      pump()
      onChange(i)
    }
  }

  function pump() {
    while (pending.size < 2) {
      const pos = queue.findIndex((job) => !pending.has(job.i))
      if (pos < 0) return
      const [{ i, zoom }] = queue.splice(pos, 1)
      if (!full.has(i) && (zoom || !loaded.has(i))) void load(i, zoom)
    }
  }

  function request(i: number, zoom = false) {
    zoom = zoom || !frames
    if (full.has(i) || (!zoom && loaded.has(i)) || (pending.has(i) && (!zoom || pending.get(i)))) return
    failed.delete(i)
    const position = queue.findIndex((job) => job.i === i)
    if (position >= 0) zoom = queue.splice(position, 1)[0].zoom || zoom
    queue.unshift({ i, zoom })
    pump()
  }

  function warm() {
    for (let i = 0; i < 9; i++) {
      if (!loaded.has(i) && !pending.has(i) && !queue.some((job) => job.i === i))
        queue.push({ i, zoom: !frames })
    }
    pump()
  }

  return { request, warm, get: (i: number) => loaded.get(i), failed: (i: number) => failed.has(i) }
}
