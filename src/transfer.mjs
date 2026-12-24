// Downloads are release-specific encrypted files. Keep partial bytes in memory
// and authenticate the entire file before exposing any image to the page.
export async function downloadBytes(name, idleMs = 12000) {
  const chunks = []
  let offset = 0
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController()
    let timer
    function progress() {
      clearTimeout(timer)
      timer = setTimeout(() => controller.abort(), idleMs)
    }
    try {
      progress()
      const response = await fetch('./' + name, {
        cache: 'no-store',
        headers: offset ? { Range: `bytes=${offset}-` } : {},
        signal: controller.signal,
      })
      if (!response.ok) throw Error('File unavailable: ' + response.status)
      let total = Number(response.headers.get('Content-Length'))
      if (response.status === 206) {
        const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range') || '')
        if (!range || Number(range[1]) !== offset) throw Error('Unexpected range')
        total = Number(range[3])
      } else {
        // A server that ignores Range sends a fresh copy.
        offset = 0
        chunks.length = 0
      }
      if (!response.body?.getReader) {
        chunks.push(new Uint8Array(await response.arrayBuffer()))
      } else {
        const reader = response.body.getReader()
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          progress()
          chunks.push(value)
          offset += value.byteLength
        }
        if (total && !response.headers.has('Content-Encoding') && offset !== total)
          throw Error('Incomplete file')
      }
      const result = new Uint8Array(chunks.reduce((n, chunk) => n + chunk.byteLength, 0))
      let pos = 0
      for (const chunk of chunks) {
        result.set(chunk, pos)
        pos += chunk.byteLength
      }
      return result
    } catch (error) {
      if (attempt >= 1) throw error
      await new Promise((resolve) => setTimeout(resolve, 300))
    } finally {
      clearTimeout(timer)
    }
  }
}
