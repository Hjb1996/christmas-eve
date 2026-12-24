import { test } from 'node:test'
import assert from 'node:assert/strict'
import { downloadBytes } from '../src/transfer.mjs'

const expected = new Uint8Array([10, 20, 30, 40, 50, 60])

for (const supportsRange of [true, false]) {
  test('Resume interrupted data, server supports Range: ' + supportsRange, async (t) => {
    const calls = []
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      calls.push(options.headers.Range)
      if (calls.length === 1) {
        return new Response(expected.slice(0, 3), { headers: { 'Content-Length': '6' } })
      }
      return supportsRange
        ? new Response(expected.slice(3), { status: 206, headers: { 'Content-Range': 'bytes 3-5/6' } })
        : new Response(expected)
    })
    assert.deepEqual(await downloadBytes('test.bin'), expected)
    assert.deepEqual(calls, [undefined, 'bytes=3-'])
  })
}

test('A slow transfer with progress may take longer than the idle timeout', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
    return new Response(
      new ReadableStream({
        start(controller) {
          let count = 0
          const timer = setInterval(() => {
            controller.enqueue(expected.slice(count, ++count))
            if (count === expected.length) {
              clearInterval(timer)
              controller.close()
            }
          }, 55)
          signal.addEventListener('abort', () => {
            clearInterval(timer)
            controller.error(Error('timeout'))
          })
        },
      })
    )
  })
  assert.deepEqual(await downloadBytes('slow.bin', 250), expected)
  assert.equal(fetch.mock.callCount(), 1)
})

test('A stalled request times out, retries once and rejects the wrong range', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
    if (!fetch.mock.callCount())
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(expected.slice(0, 2))
            signal.addEventListener('abort', () => controller.error(Error('timeout')))
          },
        })
      )
    return new Response(expected.slice(3), { status: 206, headers: { 'Content-Range': 'bytes 3-5/6' } })
  })
  await assert.rejects(downloadBytes('wrong.bin', 80), /Unexpected range/)
  assert.equal(fetch.mock.callCount(), 2)
})
