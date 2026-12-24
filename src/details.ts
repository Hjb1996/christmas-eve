import { unlockBytes } from './vault.mjs'

// Fetch in playback order, but give a manual selection the next free slot.
export function detailLoader(file: string, secret: Uint8Array, onChange: (i: number) => void) {
  const tag = /^memories-([0-9a-f]{16})\.bin$/.exec(file)?.[1]
  if (!tag) throw Error('Invalid gift file')
  const loaded = new Map<number, string>()
  const pending = new Set<number>()
  const failed = new Set<number>()
  const queue: number[] = []

  async function download(i: number) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 15000)
    let url: string | undefined
    try {
      const name = `photo-${tag}-${i + 1}.bin`
      const response = await fetch('./' + name, { cache: 'no-store', signal: controller.signal })
      if (!response.ok) throw Error('Photo unavailable')
      const data = await unlockBytes(new Uint8Array(await response.arrayBuffer()), secret, name)
      url = URL.createObjectURL(new Blob([data], { type: 'image/webp' }))
      const img = new Image()
      const ready = new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = reject
      })
      img.src = url
      await ready
      if (img.decode) await img.decode()
      loaded.set(i, url)
    } finally {
      clearTimeout(timer)
      if (url && !loaded.has(i)) URL.revokeObjectURL(url)
    }
  }

  async function load(i: number) {
    failed.delete(i)
    pending.add(i)
    try {
      await download(i)
    } catch {
      try {
        await download(i)
      } catch {
        failed.add(i)
      }
    }
    pending.delete(i)
    pump()
    onChange(i)
  }

  function pump() {
    while (pending.size < 2 && queue.length) void load(queue.shift()!)
  }

  function request(i: number) {
    if (loaded.has(i) || pending.has(i)) return
    const position = queue.indexOf(i)
    if (position >= 0) queue.splice(position, 1)
    queue.unshift(i)
    pump()
  }

  function warm() {
    for (let i = 0; i < 9; i++) {
      if (!loaded.has(i) && !pending.has(i) && !queue.includes(i)) queue.push(i)
    }
    pump()
  }

  return { request, warm, get: (i: number) => loaded.get(i), failed: (i: number) => failed.has(i) }
}
